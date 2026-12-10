import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createInvitationValidator, loadPublishedInvitation } from '../src/index.js'

const manifest = { protocolVersion: 1, id: 'template-example', version: '0.1.0' }
const data = { value: 'Demo' }
const snapshot = { protocolVersion: 1, templateId: manifest.id, templateVersion: manifest.version, data }
const validate = createInvitationValidator({
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  type: 'object', additionalProperties: false, required: ['value'],
  properties: { value: { type: 'string', minLength: 1, 'x-ui-widget': 'text' } },
})

const load = (fetcher) => loadPublishedInvitation({
  manifest, validate, fetcher, documentUrl: 'https://examples.invalid/library/version/path/?some=1#ignored',
})

test('loads the relative published snapshot without credentials or redirects', async () => {
  const result = await load(async (url, options) => {
    assert.equal(url.href, 'https://examples.invalid/library/version/path/invitation.json')
    assert.deepEqual(options, { credentials: 'omit', redirect: 'error' })
    return Response.json(snapshot)
  })
  assert.deepEqual(result, data)
})

test('rejects invalid snapshots, HTTP failure and malformed JSON without substituting defaults', async () => {
  for (const invalid of [null, [], { ...snapshot, protocolVersion: 2 }, { ...snapshot, templateId: 'other' },
    { ...snapshot, templateVersion: '0.2.0' }, { ...snapshot, data: { value: 42 } }, { ...snapshot, extra: true }]) {
    await assert.rejects(load(async () => Response.json(invalid)), /Incompatible/)
  }
  await assert.rejects(load(async () => new Response(null, { status: 404 })), /not found/)
  await assert.rejects(load(async () => new Response('not json')), SyntaxError)
})

test('validator does not coerce, add defaults, allow network refs, or accept structured-clone-only values', () => {
  assert.equal(validate(data), true)
  assert.equal(validate({ value: 3 }), false)
  assert.equal(validate({}), false)
  assert.equal(validate(JSON.parse('{"value":"ok","__proto__":{}}')), false)
  const open = createInvitationValidator({})
  for (const item of [NaN, Infinity, new Map(), new Date(), new Array(2), [undefined], { value: 1n }]) {
    assert.equal(open(item), false)
  }
  assert.throws(() => createInvitationValidator({ $ref: 'https://unrelated.invalid/schema' }))
})
