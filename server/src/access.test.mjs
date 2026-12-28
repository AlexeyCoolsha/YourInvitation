import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { mkdtempSync, rmSync, writeFileSync, readdirSync } from 'node:fs'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { makeRelease } from './release-fixture.mjs'
import { createApiServer } from './http.js'
import { openTemplateRegistry } from './template-registry.mjs'

const password = () => randomBytes(24).toString('base64url')
const origin = 'https://site.test'

async function fixture(t, appOrigin = origin) {
  let time = Date.now()
  const root = mkdtempSync(join(tmpdir(), 'access-'))
  const databasePath = join(root, 'test.sqlite')
  const releaseInbox = join(root, 'releases')
  const artifactRoot = join(root, 'artifacts')
  const registry = openTemplateRegistry({ databasePath, releaseInbox, artifactRoot, now: () => time })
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
          if (!data) return reject(new Error(`Empty response for ${method} ${path} (${res.statusCode})`))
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
    return { cookie: result.cookie, setCookie: result.setCookie, user, credentials: body }
  }
  return { registry, db, releaseInbox, artifactRoot, errors, call, account, advance(ms) { time += ms } }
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

async function invitationFixture(t) {
  const f = await fixture(t)
  const { db, call, account } = f
  const admin = await account('operator', 'ADMIN')
  const alice = await account('alice')
  const bob = await account('bob')
  db.exec(`
    INSERT INTO template_categories (slug, name) VALUES ('wedding', 'Wedding');
    INSERT INTO templates (id, category_id, price_minor) VALUES ('example', 'wedding', 100);
  `)
  const schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema', type: 'object',
    required: ['note'], additionalProperties: false, properties: { note: { type: 'string' } },
  }
  db.prepare(`INSERT INTO template_versions
    (template_id, version, manifest_json, schema_json, defaults_json, preview_path, published_path, checksum)
    VALUES ('example', '1.0.0', '{"name":"Example"}', ?, '{"note":"private"}', 'preview','published', ?)`)
    .run(JSON.stringify(schema), 'a'.repeat(64))

  const create = (owner, title) => ({
    method: 'POST', cookie: admin.cookie,
    body: { ownerId: owner.user.id, title, templateId: 'example', templateVersion: '1.0.0' },
  })
  const first = await call('invitations', create(alice, 'Alice event'))
  const second = await call('invitations', create(bob, 'Bob event'))
  assert.equal(first.status, 200)
  assert.equal(second.status, 200)
  return { ...f, admin, alice, bob, create, a: first.body.draft, b: second.body.draft }
}

test('guest, two owners and admin see only authorized invitations, statuses and drafts', async t => {
  const { db, call, admin, alice, bob, a, b } = await invitationFixture(t)
  db.prepare(`INSERT INTO invitation_publications (invitation_id, revision, protocol_version, data_json)
    VALUES (?, 1, 1, '{}')`).run(b.id)
  db.prepare('INSERT INTO active_publications VALUES (?, 1)').run(b.id)
  assert.equal((await call('templates')).body.templates[0].id, 'example')
  for (const path of ['invitations', 'invitations/' + a.id, 'invitations/' + b.id + '/draft']) {
    assert.equal((await call(path)).status, 401)
  }
  for (const [owner, own, other, status] of [[alice, a, b, 'draft'], [bob, b, a, 'published']]) {
    const options = { cookie: owner.cookie, headers: { 'x-role': 'ADMIN', 'x-owner-id': other.ownerId } }
    const list = await call('invitations?role=ADMIN&ownerId=' + other.ownerId, options)
    assert.deepEqual(list.body.invitations.map(row => row.id), [own.id])
    assert.equal(list.body.invitations[0].status, status)
    assert.equal(JSON.stringify(list.body).includes('private'), false)
    const detail = await call('invitations/' + own.id, options)
    assert.deepEqual(detail.body.invitation, list.body.invitations[0])
    const foreign = await call('invitations/' + other.id, options)
    assert.equal(foreign.status, 404)
    assert.deepEqual(foreign.body, (await call('invitations/missing', options)).body)
    for (const id of [own.id, other.id]) {
      assert.equal((await call('invitations/' + id + '/draft', options)).status, 403)
    }
  }
  assert.equal((await call('invitations', admin)).body.invitations.length, 2)
  assert.deepEqual((await call('invitations/' + a.id + '/draft', admin)).body.draft, a)
})

test('only admin can create and edit, stale sessions and forged fields never change invitations', async t => {
  const { db, call, admin, alice, bob, create, a } = await invitationFixture(t)
  const path = 'invitations/' + a.id + '/draft'
  const edit = { method: 'PUT', cookie: admin.cookie, body: { expectedRevision: 1, data: { note: 'saved' } } }
  const insert = create(alice, 'Another')
  for (const [cookie, status] of [[null, 401], [alice.cookie, 403], [bob.cookie, 403]]) {
    assert.equal((await call(path, { ...edit, cookie, headers: { 'x-role': 'ADMIN' } })).status, status)
    assert.equal((await call('invitations', { ...insert, cookie })).status, status)
  }
  for (const [target, options] of [[path, edit], ['invitations', insert]]) {
    assert.equal((await call(target, { ...options, headers: { origin: 'https://preview.test' } })).status, 403)
    assert.equal((await call(target, { ...options, body: { ...options.body, role: 'ADMIN' } })).status, 400)
  }
  assert.equal((await call(path, { ...edit, body: { ...edit.body, ownerId: bob.user.id } })).status, 400)
  assert.equal((await call(path, { ...edit, body: { expectedRevision: 1, data: {} } })).status, 400)
  assert.equal(db.prepare('SELECT count(*) n FROM invitations').get().n, 2)
  assert.deepEqual((await call(path, admin)).body.draft, a)
  const saved = await call(path, edit)
  assert.equal(saved.body.draft.revision, 2)
  assert.deepEqual(saved.body.draft.data, edit.body.data)
  assert.equal((await call(path, edit)).status, 409)
  assert.throws(() => db.prepare("UPDATE users SET role = 'USER' WHERE id = ?").run(admin.user.id), /permanent/)
  db.prepare("UPDATE users SET role = 'ADMIN' WHERE id = ?").run(alice.user.id)
  assert.equal((await call(path, alice)).status, 200)
  db.prepare("UPDATE users SET role = 'USER' WHERE id = ?").run(alice.user.id)
  assert.equal((await call(path, { ...edit, cookie: alice.cookie })).status, 403)
  assert.equal(db.prepare('SELECT revision FROM invitation_drafts WHERE invitation_id = ?').get(a.id).revision, 2)
})

test('audit is admin-only, filters by invitation, paginates equal times and omits secrets', async t => {
  const { db, call, admin, alice, a, b, errors } = await invitationFixture(t)
  const path = 'invitations/' + a.id + '/draft'
  const note = 'confidential-configuration'
  const change = { method: 'PUT', cookie: admin.cookie, body: { expectedRevision: 1, data: { note } } }
  assert.equal((await call(path, change)).status, 200)
  assert.equal((await call(path, change)).status, 409)
  assert.equal((await call(path, { ...change, cookie: alice.cookie })).status, 403)
  assert.equal((await call('audit')).status, 401)
  assert.equal((await call('audit?role=ADMIN', alice)).status, 403)
  for (const invalid of ['limit=0', 'limit=101', 'before=bad', 'limit=1&limit=2', 'invitationId=']) {
    assert.equal((await call('audit?' + invalid, admin)).status, 400)
  }
  const filter = 'audit?invitationId=' + a.id
  const page = (await call(filter + '&limit=2', admin)).body
  assert.deepEqual(page.events.map(event => event.result), ['denied', 'conflict'])
  assert.deepEqual(page.events.map(event => event.actorId), [alice.user.id, admin.user.id])
  assert.equal(page.nextBefore, page.events[1].id)
  const next = (await call(filter + '&limit=2&before=' + page.nextBefore, admin)).body
  assert.equal(next.nextBefore, null)
  const events = [...page.events, ...next.events]
  assert.deepEqual(events.map(event => event.action), ['draft.save', 'draft.save', 'draft.save', 'invitation.create'])
  assert.equal(new Set(events.map(event => event.occurredAt)).size, 1)
  assert.ok(events.every((event, index) => event.objectId === a.id && (!index || event.id < events[index - 1].id)))
  assert.deepEqual(events, (await call(filter, admin)).body.events)
  assert.equal((await call('audit?invitationId=' + b.id, admin)).body.events.length, 1)
  const all = (await call('audit', admin)).body.events
  assert.ok(all.some(event => event.action === 'account.bootstrap'))
  assert.ok(all.some(event => event.action === 'session.login'))
  const stored = db.prepare('SELECT * FROM audit_events').all()
  assert.ok(!JSON.stringify(stored).includes('alice'))
  assert.equal(all.find(e => e.action === 'account.bootstrap').objectLogin, 'operator')
  assert.equal(all.find(e => e.action === 'account.bootstrap').actorLogin, null)
  assert.equal(all.find(e => e.action === 'session.login' && e.actorId === alice.user.id).actorLogin, 'alice')
  assert.equal(page.events[0].objectLogin, null)
  const serialized = JSON.stringify([all, stored, errors])
  for (const secret of [note, 'Alice event', admin.cookie.split('=')[1], admin.credentials.password]) {
    assert.equal(serialized.includes(secret), false)
  }
  await call('auth/logout', { method: 'POST', cookie: admin.cookie })
  assert.equal((await call('audit', admin)).status, 401)
})

test('audit failure rolls back draft and creation, and no success is reported after rollback', async t => {
  const { db, call, admin, alice, create, a, errors } = await invitationFixture(t)
  db.exec(`CREATE TRIGGER fail_success BEFORE INSERT ON audit_events WHEN NEW.result = 'success'
    BEGIN SELECT RAISE(ABORT, 'test-only sensitive failure'); END`)
  const path = 'invitations/' + a.id + '/draft'
  const edit = { method: 'PUT', cookie: admin.cookie, body: { expectedRevision: 1, data: { note: 'must not persist' } } }
  const failed = await call(path, edit)
  assert.equal(failed.status, 500)
  assert.deepEqual(failed.body, { error: 'internal_error' })
  assert.equal((await call('invitations', create(alice, 'Rollback'))).status, 500)
  assert.equal(db.prepare('SELECT count(*) n FROM invitations').get().n, 2)
  assert.deepEqual((await call(path, admin)).body.draft, a)
  const events = (await call('audit?invitationId=' + a.id, admin)).body.events
  assert.deepEqual(events.map(event => event.result), ['failed', 'success'])
  assert.equal(events[1].action, 'invitation.create')
  assert.deepEqual(errors, ['Private API request failed', 'Private API request failed'])
  db.exec('DROP TRIGGER fail_success')
  assert.equal((await call(path, edit)).status, 200)
  assert.equal((await call('audit?invitationId=' + a.id, admin)).body.events[0].result, 'success')
})

test('only admins see owner choices and creation checks current catalog eligibility', async t => {
  const { db, call, admin, alice, bob, create, a } = await invitationFixture(t)
  const path = 'admin/options'
  assert.equal((await call(path)).status, 401)
  assert.equal((await call(path, alice)).status, 403)
  const options = (await call(path, admin)).body
  assert.deepEqual(options.owners, [{ id: alice.user.id, login: 'alice' }, { id: bob.user.id, login: 'bob' }])
  assert.equal(options.templates[0].version, '1.0.0')
  assert.deepEqual(a.data, { note: 'private' })
  assert.equal((await call('invitations', create(admin, 'Bad owner'))).status, 404)
  db.exec('UPDATE template_categories SET is_active = 0')
  assert.equal((await call('admin/templates')).status, 401)
  assert.equal((await call('admin/templates', alice)).status, 403)
  assert.deepEqual((await call('admin/templates', admin)).body.templates, [{
    id: 'example', name: 'Example', category: 'Wedding', version: '1.0.0', isActive: true, categoryActive: false,
  }])
  assert.deepEqual((await call(path, admin)).body.templates, [])
  assert.equal((await call('invitations', create(alice, 'Stale'))).status, 409)
  assert.deepEqual((await call('invitations/' + a.id + '/draft', admin)).body.draft, a)
  assert.equal((await call('invitations', admin)).body.invitations.length, 2)
})

test('trusted releases require admin, review, immutable versions and atomic audit', async t => {
  const { call, registry, releaseInbox, artifactRoot, db, account } = await fixture(t)
  const admin = await account('operator', 'ADMIN')
  const user = await account('owner')
  const path = 'admin/releases'
  const slot = 'incoming'
  const dir = join(releaseInbox, slot)
  const post = (body, actor = admin) => ({ method: 'POST', cookie: actor?.cookie, body })
  const inspect = () => call(path + '/inspect', post({ slot }))
  const register = (checksum, actor) => call(path + '/register', post({ slot, checksum }, actor))
  assert.deepEqual((await call(path, admin)).body.slots, [])
  const first = makeRelease(dir)
  for (const [actor, code] of [[null, 401], [user, 403]]) {
    assert.equal((await call(path, actor || {})).status, code)
    assert.equal((await call(path + '/inspect', post({ slot }, actor))).status, code)
    assert.equal((await register(first, actor)).status, code)
  }
  assert.equal((await call(path + '/inspect', post({ slot: '../incoming' }))).status, 400)
  assert.equal((await call(path + '/register', post({ slot, checksum: first, path: dir }))).status, 400)
  assert.equal((await inspect()).body.status, 'unknown_category')
  assert.equal((await register(first)).status, 422)
  registry.createCategory({ slug: 'wedding', name: 'Wedding' })
  const review = (await inspect()).body
  assert.equal(review.status, 'ready')
  assert.equal(review.checksum, first)
  assert.equal(review.builds.length, 2)
  assert.ok(!JSON.stringify(review).includes('defaults'))
  assert.equal((await register(first)).body.status, 'registered')
  assert.equal((await register(first)).body.status, 'unchanged')
  const draft = registry.drafts.create({ ownerId: user.user.id, title: 'Pinned', templateId: 'example', templateVersion: '1.0.0' })
  db.prepare("INSERT INTO invitation_publications (invitation_id, revision, protocol_version, data_json) VALUES (?,1,1,'{}')").run(draft.id)
  db.prepare('INSERT INTO active_publications VALUES (?,1)').run(draft.id)
  writeFileSync(join(dir, 'dist-preview', 'assets', 'main.js'), 'changed')
  assert.equal((await inspect()).status, 422)
  assert.equal((await register(first)).status, 422)
  rmSync(join(dir, 'checksum.txt'))
  const conflict = makeRelease(dir, '1.0.0', 'Changed')
  assert.equal((await inspect()).body.status, 'version_conflict')
  assert.equal((await register(conflict)).status, 409)
  rmSync(join(dir, 'checksum.txt'))
  const second = makeRelease(dir, '1.1.0')
  assert.equal((await register(first)).body.error, 'package_changed')
  db.exec(`CREATE TRIGGER fail_log BEFORE INSERT ON audit_events WHEN NEW.result = 'success'
    BEGIN SELECT RAISE(ABORT, 'audit failure'); END`)
  assert.equal((await register(second)).status, 500)
  assert.deepEqual(readdirSync(join(artifactRoot, 'example')), [first])
  assert.equal((await call('templates')).body.templates[0].version, '1.0.0')
  db.exec('DROP TRIGGER fail_log')
  assert.equal((await register(second)).status, 200)
  assert.equal((await call('templates')).body.templates[0].version, '1.1.0')
  assert.equal(registry.drafts.read(draft.id).templateVersion, '1.0.0')
  assert.ok(registry.previewRelease('example', '1.0.0'))
  assert.equal((await call('invitations/' + draft.id, user)).body.invitation.status, 'published')
  const events = (await call('audit', admin)).body.events.filter(e => e.action === 'template.register')
  assert.deepEqual(events.map(e => e.result), ['success', 'failed', 'conflict', 'conflict', 'failed', 'unchanged', 'success', 'failed', 'denied'])
  assert.equal(events[0].objectId, 'example@1.1.0')
  assert.equal(events[0].actorId, admin.user.id)
})
test('registration creates a private profile and session atomically, never accepting role input', async t => {
  const { db, call, account } = await fixture(t)
  const admin = await account('admin', 'ADMIN')
  const body = { login: 'NewUser', email: 'Example@site.test', firstName: 'Анна', lastName: 'Орлова',
    birthDate: '2000-02-29', consent: true, password: password() }
  const register = (patch, headers) => call('auth/register', { method: 'POST', body: { ...body, ...patch }, headers })
  for (const patch of [{ role: 'ADMIN' }, { permanent: true }, { firstName: '  ' }, { email: 'bad' },
    { consent: false }, { password: 'short' }, { birthDate: '2001-02-29' }, { birthDate: '2999-01-01' }]) {
    assert.equal((await register(patch)).status, 400)
  }
  assert.equal((await register({}, { origin: 'https://other.test' })).status, 403)
  db.exec("CREATE TRIGGER broken BEFORE INSERT ON sessions BEGIN SELECT RAISE(ABORT, 'failed'); END")
  assert.equal((await register()).status, 500)
  assert.equal(db.prepare('SELECT count(*) n FROM users').get().n, 1)
  db.exec('DROP TRIGGER broken')
  const results = await Promise.all([register(), register()])
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409])
  const session = results.find(r => r.status === 200)
  const { id } = session.body.user
  assert.deepEqual(session.body.user, { id, role: 'USER', login: 'NewUser', permanent: false })
  assert.deepEqual((await call('auth/session', { cookie: session.cookie })).body, session.body)
  assert.equal((await register({ login: 'other', email: 'example@site.test' })).status, 409)
  assert.equal((await register({ login: 'newuser', email: 'other@site.test' })).status, 409)
  assert.equal(db.prepare('SELECT birth_date FROM account_profiles WHERE user_id = ?').get(id).birth_date, body.birthDate)
  assert.equal((await call('admin/users', { cookie: session.cookie })).status, 403)
  assert.equal((await call('admin/users')).status, 401)
  const events = (await call('audit', admin)).body.events
  assert.equal(events.filter(e => e.action === 'account.register').length, 1)
  for (const field of ['email', 'firstName', 'lastName', 'birthDate', 'password']) {
    assert.ok(!JSON.stringify(events).includes(body[field]))
  }
  for (const login of ['newuser', 'EXAMPLE@site.test']) {
    const result = await call('auth/login', { method: 'POST', body: { login, password: body.password } })
    assert.deepEqual(result.body, session.body)
  }
})

test('only the permanent admin changes roles and revokes sessions, including after promotion', async t => {
  const { db, call, account } = await fixture(t)
  const root = await account('admin', 'ADMIN')
  const alice = await account('alice')
  const bob = await account('bob')
  const change = (actor, target, action) => call('admin/users/' + target.user.id + '/' + action,
    { method: 'POST', cookie: actor.cookie, body: {} })
  assert.equal((await change(alice, alice, 'promote')).status, 403)
  assert.equal((await change(root, root, 'demote')).status, 409)
  assert.equal((await change(root, root, 'revoke')).status, 409)
  assert.equal((await change(root, alice, 'promote')).status, 200)
  assert.equal((await call('auth/session', alice)).status, 401)
  const elevated = await call('auth/login', { method: 'POST', body: alice.credentials })
  assert.equal(elevated.body.user.role, 'ADMIN')
  assert.equal((await call('admin/users', { cookie: elevated.cookie })).body.canManage, false)
  assert.equal((await change(elevated, root, 'demote')).status, 403)
  assert.equal((await change(elevated, bob, 'promote')).status, 403)
  assert.equal((await change(root, alice, 'demote')).status, 200)
  assert.equal((await call('admin/users', { cookie: elevated.cookie })).status, 401)
  assert.equal((await change(root, bob, 'revoke')).status, 200)
  assert.equal((await call('auth/session', bob)).status, 401)
  assert.equal(db.prepare("SELECT count(*) n FROM users WHERE role='ADMIN'").get().n, 1)
  const events = (await call('audit', root)).body.events
  assert.ok(events.some(e => e.action === 'account.demote' && e.objectLogin === 'alice' && e.result === 'success'))
})

test('local Vite accepts the localhost alias only on the configured port with matching origin', async t => {
  const { call } = await fixture(t, 'http://127.0.0.1:5173')
  const post = (host, origin) => call('auth/logout', { method: 'POST', headers: { host, origin } })
  assert.equal((await post('localhost:5173', 'http://localhost:5173')).status, 200)
  assert.equal((await post('localhost:5173', 'http://127.0.0.1:5173')).status, 403)
  assert.equal((await post('localhost:3002', 'http://localhost:3002')).status, 403)
  assert.equal((await post('example.test:5173', 'http://example.test:5173')).status, 403)
})
