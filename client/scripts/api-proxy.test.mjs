import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer as createViteServer } from 'vite'

test('Vite forwards browser Host and Origin unchanged for private API requests', async t => {
  const api = createServer((request, response) => {
    const { host, origin } = request.headers
    request.resume()
    response.end(JSON.stringify({ host, origin, path: request.url, marker: request.headers['x-invitation-request'] }))
  })
  api.listen(0, '127.0.0.1')
  await once(api, 'listening')
  const oldPort = process.env.API_PORT
  let vite
  t.after(async () => {
    if (oldPort === undefined) delete process.env.API_PORT
    else process.env.API_PORT = oldPort
    await vite?.close()
    api.closeAllConnections()
    await new Promise(resolve => api.close(resolve))
  })
  process.env.API_PORT = String(api.address().port)
  vite = await createViteServer({
    root: fileURLToPath(new URL('../', import.meta.url)),
    server: { port: 0, open: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    logLevel: 'error',
  })
  await vite.listen()
  const { host, origin } = new URL(vite.resolvedUrls.local[0])
  const path = '/api/auth/login'
  const response = await fetch(origin + path, {
    method: 'POST', headers: { origin, 'x-invitation-request': '1', 'content-type': 'application/json' }, body: '{}',
  })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { host, origin, path, marker: '1' })
})
