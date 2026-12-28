import {
  lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync,
  renameSync, rmSync, writeFileSync,
} from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { connect } from './database.mjs'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'
import { createInvitationAccess } from './invitation-access.mjs'
import { createAccountAdmin } from './account-admin.mjs'
import { createAudit } from './audit.mjs'
import { createTemplateAdmin } from './template-admin.mjs'
import { ApiError, createAuth } from './auth.mjs'
import { createDraftRepository } from './invitation-drafts.mjs'
import { inspectTemplatePackage } from '../src/template-package.mjs'

const project = fileURLToPath(new URL('../../', import.meta.url))
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const transaction = (db, work) => db.transaction(work)

function checkedSlug(value) {
  if (typeof value !== 'string' || value.length > 64 || value !== value.trim() || !slugPattern.test(value)
    || /^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])$/.test(value)) {
    throw new Error('Expected a portable lowercase slug')
  }
  return value
}

function checkedInteger(value, label, min = 0) {
  if (!Number.isSafeInteger(value) || value < min) throw new Error(`Invalid ${label}: expected an integer >= ${min}`)
  return value
}

function checkedActive(value) {
  if (typeof value !== 'boolean') throw new Error('isActive must be a boolean')
  return Number(value)
}

function probe(path) {
  return lstatSync(path, { throwIfNoEntry: false })
}

function isLinked(path, entry) {
  return entry.isSymbolicLink() || (process.platform === 'win32'
    && relative(path, realpathSync.native(path)) !== '')
}

function checkDirectory(path) {
  const entry = probe(path)
  if (entry && (!entry.isDirectory() || isLinked(path, entry))) {
    throw new Error(`Artifact directory must not be a symlink or file: ${path}`)
  }
  return Boolean(entry)
}

function inside(root, path) {
  const fromRoot = relative(root, path)
  return fromRoot === '' || (fromRoot !== '..' && !fromRoot.startsWith(`..${sep}`) && !isAbsolute(fromRoot))
}

function prepareArtifactRoot(root) {
  const client = join(project, 'client')
  if (inside(client, root) || inside(realpathSync(client), root)) {
    throw new Error('Artifact storage must be outside client (including client/public)')
  }
  for (let path = root; ; path = dirname(path)) {
    checkDirectory(path)
    if (dirname(path) === path) break
  }
  mkdirSync(root, { recursive: true })
}

function verifyInstalled(root, files) {
  const expected = new Map(files.map(({ target, relativePath, content }) => [`${target}/${relativePath}`, content]))
  function visit(directory, prefix = '') {
    if (!checkDirectory(directory)) throw new Error(`Expected artifact directory: ${directory}`)
    for (const name of readdirSync(directory)) {
      const path = join(directory, name)
      const key = `${prefix}${name}`
      const entry = lstatSync(path)
      if (entry.isDirectory() && [...expected.keys()].some((file) => file.startsWith(`${key}/`))) {
        visit(path, `${key}/`)
      } else if (entry.isFile() && entry.nlink === 1 && !isLinked(path, entry) && expected.has(key)
        && entry.size === expected.get(key).length && expected.get(key).equals(readFileSync(path))) {
        expected.delete(key)
      } else {
        throw new Error(`Stored artifacts differ from verified package: ${key}`)
      }
    }
  }
  visit(root)
  if (expected.size) throw new Error('Stored artifacts are incomplete')
}

const categoryFields = 'slug, name, description, sort_order AS "sortOrder", is_active AS "isActive"'
const templateFields = `t.id, t.category_id AS category, t.price_minor AS "priceMinor", t.is_active AS "isActive",
  v.version, (v.manifest_json::jsonb ->> 'name') AS name`
const latestVersion = `JOIN template_versions v ON v.release_order = (
  SELECT release_order FROM template_versions WHERE template_id = t.id ORDER BY release_order DESC LIMIT 1
)`
const asActive = ({ isActive, ...row }) => ({ ...row, isActive: Boolean(isActive) })

export async function openTemplateRegistry({ artifactRoot, releaseInbox, now } = {}) {
  let local = {}
  try {
    local = parseEnv(readFileSync(join(project, '.env'), 'utf8'))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  const inbox = resolve(project, releaseInbox ?? process.env.TEMPLATE_RELEASE_INBOX ?? local.TEMPLATE_RELEASE_INBOX ?? 'storage/releases')
  const root = resolve(project, artifactRoot ?? process.env.TEMPLATE_ARTIFACT_ROOT ?? local.TEMPLATE_ARTIFACT_ROOT ?? 'storage/artifacts')
  const db = await connect(process.env.DATABASE_URL ?? local.DATABASE_URL)

  async function categories(publicOnly) {
    return (await db.prepare(`SELECT ${categoryFields} FROM template_categories ${publicOnly ? 'WHERE is_active = 1' : ''}
      ORDER BY sort_order, slug`).all()).map(asActive)
  }

  async function templates({ category } = {}, publicOnly, includeCover = false) {
    if (category !== undefined) checkedSlug(category)
    return (await db.prepare(`SELECT ${templateFields}${includeCover ? ", (v.manifest_json::jsonb ->> 'cover') AS cover" : ""} FROM templates t
      JOIN template_categories c ON c.slug = t.category_id ${latestVersion}
      WHERE (?::text IS NULL OR t.category_id = ?) ${publicOnly ? 'AND t.is_active = 1 AND c.is_active = 1' : ''}
      ORDER BY c.sort_order, c.slug, t.id`).all(category ?? null, category ?? null)).map(asActive)
  }

  async function describe({ manifest: { id, category, version }, checksum }) {
    const template = await db.prepare('SELECT category_id, is_active FROM templates WHERE id = ?').get(id)
    const categoryId = template?.category_id ?? category
    const group = await db.prepare('SELECT is_active FROM template_categories WHERE slug = ?').get(categoryId)
    const existing = await db.prepare('SELECT checksum FROM template_versions WHERE template_id = ? AND version = ?').get(id, version)
    const status = !group ? 'unknown_category' : !existing ? 'ready'
      : existing.checksum === checksum ? 'unchanged' : 'version_conflict'
    return { status, category: categoryId, active: Boolean(group?.is_active && (template?.is_active ?? true)) }
  }

  async function install({ manifest, schema, defaults, checksum, files }, { category, priceMinor, isActive }, record) {
    const { id, version } = manifest
    checkedSlug(id)
    if (category !== undefined) checkedSlug(category)
    if (priceMinor !== undefined) checkedInteger(priceMinor, 'priceMinor')
    if (isActive !== undefined) checkedActive(isActive)
    const parent = join(root, id)
    const destination = join(parent, checksum)
    let stage
    let installed = false
    try {
      return await transaction(db, async () => {
        const template = await db.prepare('SELECT * FROM templates WHERE id = ?').get(id)
        const categoryId = checkedSlug(category ?? template?.category_id ?? manifest.category)
        if (template && (categoryId !== template.category_id
          || (priceMinor !== undefined && priceMinor !== template.price_minor)
          || (isActive !== undefined && Number(isActive) !== template.is_active))) {
          throw new Error(`Template already exists with different catalog metadata: ${id}`)
        }
        if (!await db.prepare('SELECT 1 FROM template_categories WHERE slug = ?').get(categoryId)) {
          throw Object.assign(new ApiError(422, 'unknown_category'), { message: `Unknown template category: ${categoryId}` })
        }
        const existing = await db.prepare('SELECT checksum FROM template_versions WHERE template_id = ? AND version = ?').get(id, version)
        if (existing && existing.checksum !== checksum) throw Object.assign(new ApiError(409, 'version_conflict'), { message: `Version conflict: ${id}@${version}` })
        prepareArtifactRoot(root)
        if (!checkDirectory(parent)) mkdirSync(parent)
        if (checkDirectory(destination)) {
          // A previous process may have stopped after rename and before COMMIT.
          verifyInstalled(destination, files)
        } else if (existing) {
          throw new Error(`Registered artifacts are missing for ${id}@${version}`)
        } else {
          stage = mkdtempSync(join(root, '.stage-'))
          for (const { target, relativePath, content } of files) {
            const path = join(stage, target, relativePath)
            mkdirSync(dirname(path), { recursive: true })
            writeFileSync(path, content, { flag: 'wx', flush: true })
          }
          renameSync(stage, destination)
          stage = undefined
          installed = true
        }
        if (existing) {
          await record?.('unchanged')
          return { id, category: categoryId, version, checksum, status: 'unchanged' }
        }
        if (!template) {
          await db.prepare('INSERT INTO templates VALUES (?, ?, ?, ?)')
            .run(id, categoryId, priceMinor ?? 0, checkedActive(isActive ?? true))
        }
        await db.prepare(`INSERT INTO template_versions
          (template_id, version, manifest_json, schema_json, defaults_json, preview_path, published_path, checksum)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
          .run(id, version, JSON.stringify(manifest), JSON.stringify(schema), JSON.stringify(defaults),
            `${id}/${checksum}/preview`, `${id}/${checksum}/published`, checksum)
        await record?.('registered')
        return { id, category: categoryId, version, checksum, status: 'registered' }
      })
    } catch (error) {
      try {
        if (stage) rmSync(stage, { recursive: true, force: true })
        if (installed) {
          // A competing registrar can adopt the exact snapshot after rollback. Only remove it under the write lock.
          await transaction(db, async () => {
            if (!await db.prepare('SELECT 1 FROM template_versions WHERE template_id = ? AND checksum = ?').get(id, checksum)) {
              rmSync(destination, { recursive: true, force: true })
            }
          })
        }
      } catch (cleanupError) {
        throw new AggregateError([error, cleanupError], `${error.message}; artifact cleanup failed: ${cleanupError.message}`)
      }
      throw error
    }
  }

  const write = work => transaction(db, work)
  const audit = createAudit(db, now)
  const auth = createAuth(db, write, audit, now)
  return {
    close: () => db.close(),
    auth,
    accounts: createAccountAdmin(db, auth, write, audit),
    releases: createTemplateAdmin({ inbox, auth, audit, install, describe }),
    invitations: createInvitationAccess(db, auth, write, audit, () => templates({}, true)),
    drafts: createDraftRepository(db, write),
    async createCategory({ slug, name, description = '', sortOrder = 0, isActive = true }) {
      checkedSlug(slug)
      if (typeof name !== 'string' || !name.trim()) throw new Error('Category name is required')
      if (typeof description !== 'string') throw new Error('Category description must be a string')
      checkedInteger(sortOrder, 'sortOrder', Number.MIN_SAFE_INTEGER)
      await transaction(db, async () => {
        const existing = await db.prepare(`SELECT ${categoryFields} FROM template_categories WHERE slug = ?`).get(slug)
        if (existing) {
          if (existing.name !== name.trim() || existing.description !== description
            || existing.sortOrder !== sortOrder || Boolean(existing.isActive) !== isActive) {
            throw new Error(`Category already exists with different metadata: ${slug}`)
          }
        } else {
          await db.prepare('INSERT INTO template_categories VALUES (?, ?, ?, ?, ?)')
            .run(slug, name.trim(), description, sortOrder, checkedActive(isActive))
        }
      })
      return { slug, name: name.trim(), description, sortOrder, isActive }
    },
    listCategories: () => categories(false),
    listTemplates: (filter) => templates(filter, false),
    listPublicCategories: () => categories(true),
    listPublicTemplates: (filter, includeCover) => templates(filter, true, includeCover),
    async previewRelease(id, version) {
      const row = await db.prepare(`SELECT v.preview_path AS directory, (v.manifest_json::jsonb ->> 'cover') AS cover
        FROM template_versions v JOIN templates t ON t.id = v.template_id
        JOIN template_categories c ON c.slug = t.category_id
        WHERE t.id = ? AND v.version = ? AND t.is_active = 1 AND c.is_active = 1`).get(id, version)
      if (!row) return null
      return { root, directory: row.directory, cover: row.cover }
    },
    registerPackage(packageDir, { requireChecksum = true, ...options } = {}) {
      return install(inspectTemplatePackage(packageDir, { requireChecksum }), options)
    },
  }
}
