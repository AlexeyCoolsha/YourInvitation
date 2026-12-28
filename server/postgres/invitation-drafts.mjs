import { randomUUID } from 'node:crypto'
import { compileTemplateSchema } from '../src/template-package.mjs'

function failure(code) {
  return Object.assign(new Error(code), { code })
}

// Keep the same depth and node limits as the SDK before serializing editor input.
function encode(data) {
  let remaining = 20_000
  function visit(value, depth) {
    if (--remaining < 0 || depth > 64) throw failure('INVALID_DRAFT')
    if (value === null || typeof value === 'string' || typeof value === 'boolean' || Number.isFinite(value)) return
    if (typeof value !== 'object') throw failure('INVALID_DRAFT')
    const array = Array.isArray(value)
    if (!array && Object.getPrototypeOf(value) !== Object.prototype) throw failure('INVALID_DRAFT')
    const keys = Object.keys(value)
    if (keys.length > remaining || (array && keys.length !== value.length)) throw failure('INVALID_DRAFT')
    for (const [index, key] of keys.entries()) {
      if (array && key !== String(index)) throw failure('INVALID_DRAFT')
      visit(value[key], depth + 1)
    }
  }
  visit(data, 0)
  return JSON.stringify(data)
}

export function createDraftRepository(db, transaction) {
  // One cached validator per connection. Never resolve a draft against the latest release.
  let lastSchema
  let validate
  function validatedJson(schema, data) {
    const json = encode(data)
    if (schema !== lastSchema) {
      validate = compileTemplateSchema(JSON.parse(schema))
      lastSchema = schema
    }
    if (!validate(JSON.parse(json))) throw failure('INVALID_DRAFT')
    return json
  }

  async function read(id) {
    const row = await db.prepare(`SELECT i.id, i.owner_id AS "ownerId", i.title, i.template_id AS "templateId",
      i.template_version AS "templateVersion", d.revision, d.data_json
      FROM invitations i JOIN invitation_drafts d ON d.invitation_id = i.id WHERE i.id = ?`).get(id)
    if (!row) return null
    const { data_json, ...metadata } = row
    return { ...metadata, data: JSON.parse(data_json) }
  }

  async function create({ ownerId, title, templateId, templateVersion }) {
    if (![ownerId, title, templateId, templateVersion].every((v) => typeof v === 'string' && v.trim())) {
      throw failure('INVALID_INVITATION')
    }
    const version = await db.prepare(`SELECT schema_json, defaults_json FROM template_versions
      WHERE template_id = ? AND version = ?`).get(templateId, templateVersion)
    if (!version) throw failure('TEMPLATE_VERSION_NOT_FOUND')
    const json = validatedJson(version.schema_json, JSON.parse(version.defaults_json))
    const id = randomUUID()
    return await transaction(async () => {
      await db.prepare(`INSERT INTO invitations (id, owner_id, title, template_id, template_version)
        VALUES (?, ?, ?, ?, ?)`).run(id, ownerId, title.trim(), templateId, templateVersion)
      await db.prepare('INSERT INTO invitation_drafts (invitation_id, data_json) VALUES (?, ?)').run(id, json)
      return read(id)
    })
  }

  async function save(id, { expectedRevision, data }) {
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 1) throw failure('INVALID_REVISION')
    const version = await db.prepare(`SELECT v.schema_json FROM invitations i JOIN template_versions v
      ON v.template_id = i.template_id AND v.version = i.template_version
      WHERE i.id = ?`).get(id)
    if (!version) throw failure('DRAFT_NOT_FOUND')
    const json = validatedJson(version.schema_json, data)
    return await transaction(async () => {
      const result = await db.prepare(`UPDATE invitation_drafts SET data_json = ?, revision = revision + 1,
        updated_at = CURRENT_TIMESTAMP::text WHERE invitation_id = ? AND revision = ?`).run(json, id, expectedRevision)
      if (!result.changes) throw failure('DRAFT_CONFLICT')
      return read(id)
    })
  }

  return { create, read, save }
}
