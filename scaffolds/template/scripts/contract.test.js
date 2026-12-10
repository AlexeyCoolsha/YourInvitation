import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { createInvitationValidator, loadPublishedInvitation } from '@your-invitation/template-sdk'

const readJson = async (file) => JSON.parse(await readFile(new URL(`../${file}`, import.meta.url), 'utf8'))
const [manifest, manifestSchema, defaults, schema, pkg] = await Promise.all(
  ['manifest.json', 'manifest.schema.json', 'defaults.json', 'schema.json', 'package.json'].map(readJson),
)
const validateManifest = createInvitationValidator(manifestSchema)
const validateData = createInvitationValidator(schema)

test('manifest version and npm metadata agree; unsafe covers and invalid versions are rejected', () => {
  assert.ok(validateManifest(manifest))
  assert.equal(manifest.id, pkg.name)
  assert.equal(manifest.version, pkg.version)
  assert.equal(validateManifest({ ...manifest, id: 'Other Template' }), false)
  assert.equal(validateManifest({ ...manifest, version: '01.2.3' }), false)
  assert.equal(validateManifest({ ...manifest, version: '1.2.3-rc.1+build.2' }), true)
  assert.equal(validateManifest({ ...manifest, cover: '../cover.svg' }), false)
  assert.equal(validateManifest({ ...manifest, cover: 'https://other.invalid/cover.svg' }), false)
  assert.equal(validateManifest({ ...manifest, protocolVersion: 2 }), false)
})

test('defaults and non-wedding contents conform to the template schema', () => {
  assert.ok(validateData(defaults))
  assert.ok(validateData({ title: 'Конференция', message: 'Встречаемся в холле' }))
  assert.equal(validateData({ title: 'Мероприятие' }), false)
  assert.equal(validateData({ ...defaults, message: '' }), false)
  assert.equal(validateData({ ...defaults, unexpected: true }), false)
})

test('published loader accepts a matching snapshot, rejects missing or mismatched versions', async () => {
  const url = new URL('https://example.invalid/invite/invitation.json')
  const payload = { protocolVersion: manifest.protocolVersion, templateId: manifest.id, templateVersion: manifest.version, data: defaults }
  let response = Response.json(payload)
  const fetcher = async (requested, options) => {
    assert.equal(requested.href, url.href)
    assert.equal(options.credentials, 'omit')
    assert.equal(options.redirect, 'error')
    return response
  }
  const load = () => loadPublishedInvitation({
    manifest, validate: validateData, fetcher, documentUrl: 'https://example.invalid/invite/index.html',
  })
  assert.deepEqual(await load(), defaults)
  response = Response.json({ ...payload, templateVersion: '0.0.0' })
  await assert.rejects(load(), /Incompatible/)
  response = new Response(null, { status: 404 })
  await assert.rejects(load(), /not found/)
})
