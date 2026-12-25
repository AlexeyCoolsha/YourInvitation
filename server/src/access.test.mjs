import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { createApiServer } from './http.js'
import { openTemplateRegistry } from './template-registry.mjs'

const password = () => randomBytes(24).toString('base64url')
const origin = 'https://site.test'

async function fixture(t, appOrigin = origin) {
  let time = Date.now()
  const root = mkdtempSync(join(tmpdir(), 'access-'))
  const databasePath = join(root, 'test.sqlite')
  const registry = openTemplateRegistry({ databasePath, now: () => time })
  const db = new DatabaseSync(databasePath)
  const errors = []
  const server = createApiServer({ registry, appOrigin, reportError: error => errors.push(error) })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(async () => {
    server.closeAllConnections()
    await new Promise(resolve => server.close(resolve))
    db.close()
    registry.close()
    rmSync(root, { recursive: true, force: true })
  })

  function call(path, { method = 'GET', body, cookie, headers = {} } = {}) {
    return new Promise((resolve, reject) => {
      const req = request({
        host: '127.0.0.1', port: server.address().port, path: '/api/' + path, method,
        headers: {
          host: new URL(appOrigin).host, origin: appOrigin, 'content-type': 'application/json',
          'x-invitation-request': '1', ...(cookie && { cookie }), ...headers,
        },
      }, res => {
        let data = ''
        res.setEncoding('utf8')
        res.on('data', chunk => { data += chunk })
        res.on('end', () => {
          const setCookie = res.headers['set-cookie']?.[0]
          resolve({ status: res.statusCode, body: JSON.parse(data), setCookie, cookie: setCookie?.split(';')[0] })
        })
      })
      req.on('error', reject)
      req.end(JSON.stringify(body))
    })
  }

  async function account(login, role = 'USER') {
    const body = { login, password: password() }
    const user = await registry.auth.provision(login, body.password, role)
    const result = await call('auth/login', { method: 'POST', body })
    assert.deepEqual(result.body, { user })
    return { ...result, user, credentials: body }
  }
  return { registry, db, errors, call, account, advance(ms) { time += ms } }
}

test('operator bootstrap, secure cookie, session rotation, logout, expiry and operator revocation', async t => {
  const { call, registry, advance, db, account, errors } = await fixture(t)
  const admin = await account('operator', 'ADMIN')
  await assert.rejects(registry.auth.provision('again', password(), 'ADMIN'), { code: 'admin_exists' })
  assert.match(admin.setCookie, /^__Host-invitation=[\w-]{43}; Max-Age=28800; HttpOnly; SameSite=Strict; Secure; Path=\/$/)
  const session = cookie => call('auth/session', { cookie })
  assert.deepEqual((await session(admin.cookie)).body, { user: admin.user })
  const login = () => call('auth/login', { method: 'POST', body: admin.credentials, cookie: admin.cookie })
  const rotated = await login()
  assert.notEqual(rotated.cookie, admin.cookie)
  assert.equal((await session(admin.cookie)).status, 401)
  const logout = await call('auth/logout', { method: 'POST', cookie: rotated.cookie })
  assert.match(logout.setCookie, /Max-Age=0/)
  assert.equal((await session(rotated.cookie)).status, 401)
  const expired = await login()
  advance(28800000)
  assert.equal((await session(expired.cookie)).status, 401)
  const active = await login()
  assert.equal(registry.auth.revoke('operator'), 1)
  assert.equal((await session(active.cookie)).status, 401)
  assert.equal(db.prepare('SELECT count(*) n FROM sessions').get().n, 0)
  assert.deepEqual(errors, [])
})

test('login and logout require a trusted origin and custom header, identity comes from the server', async t => {
  const { account, call } = await fixture(t, 'http://127.0.0.1:5173')
  const { credentials, cookie, setCookie, user } = await account('local')
  assert.match(setCookie, /^invitation_dev=.*Path=\/api$/)
  const options = { method: 'POST', cookie, body: credentials }
  for (const headers of [{ origin: 'https://other.test' }, { origin: '' }, { 'x-invitation-request': '' }, { host: 'evil.test' }]) {
    for (const path of ['auth/login', 'auth/logout']) {
      assert.equal((await call(path, { ...options, headers })).status, 403)
    }
  }
  assert.equal((await call('auth/login', { ...options, body: { ...credentials, role: 'ADMIN' } })).status, 400)
  assert.equal((await call('auth/login', { ...options, body: { ...credentials, password: 'a'.repeat(5000) } })).status, 413)
  assert.equal((await call('auth/login', { ...options, headers: { 'content-type': 'text/plain' } })).status, 415)
  assert.deepEqual((await call('auth/session', { cookie, headers: { 'x-role': 'ADMIN' } })).body, { user })
  assert.equal((await call('auth/session', { cookie: cookie + '; ' + cookie })).status, 401)
})

test('failed attempts are bounded across peer headers and expire after the time window', async t => {
  const { call, advance, account } = await fixture(t)
  const { credentials } = await account('owner')
  const attempt = (login, secret) => call('auth/login', {
    method: 'POST', body: { login, password: secret }, headers: { 'x-forwarded-for': '192.0.2.1' },
  })
  const unknown = await attempt('unknown', password())
  assert.equal(unknown.status, 401)
  for (let i = 0; i < 5; i++) {
    assert.deepEqual((await attempt('OWNER', password())).body, unknown.body)
  }
  assert.equal((await attempt('owner', credentials.password)).status, 429)
  advance(900000)
  assert.equal((await attempt('owner', credentials.password)).status, 200)
})
