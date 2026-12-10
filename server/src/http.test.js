import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'
import { createApiServer } from './http.js'

test('health reports only liveness; unimplemented API routes return JSON 404', async (t) => {
  const server = createApiServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise((resolve) => server.close(resolve)))
  const base = `http://127.0.0.1:${server.address().port}`

  const health = await fetch(`${base}/api/health?probe=1`)
  assert.equal(health.status, 200)
  assert.match(health.headers.get('content-type'), /^application\/json/)
  assert.equal(health.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await health.json(), { status: 'ok' })

  const head = await fetch(`${base}/api/health`, { method: 'HEAD' })
  assert.equal(head.status, 200)
  assert.equal(await head.text(), '')

  const post = await fetch(`${base}/api/health`, { method: 'POST' })
  assert.equal(post.status, 405)
  assert.equal(post.headers.get('allow'), 'GET, HEAD')
  assert.deepEqual(await post.json(), { error: 'method_not_allowed' })

  const missing = await fetch(`${base}/api/contact-orders`, { method: 'POST' })
  assert.equal(missing.status, 404)
  assert.deepEqual(await missing.json(), { error: 'not_found' })
})
