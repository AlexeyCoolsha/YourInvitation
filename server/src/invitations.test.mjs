import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { createApiServer } from './http.js'
import { openTemplateRegistry } from './template-registry.mjs'

function inspect(path, work) {
  const db = new DatabaseSync(path)
  try {
    db.exec('PRAGMA foreign_keys = ON')
    return work(db)
  } finally {
    db.close()
  }
}

function legacyRegistry(t, connections = []) {
  const root = mkdtempSync(join(tmpdir(), 'invitations-'))
  t.after(() => {
    for (const connection of connections) connection.close()
    rmSync(root, { recursive: true, force: true })
  })
  const options = { databasePath: join(root, 'registry.sqlite'), artifactRoot: join(root, 'artifacts') }
  inspect(options.databasePath, (db) => {
    db.exec(readFileSync(new URL('../migrations/001-template-registry.sql', import.meta.url), 'utf8'))
    db.exec(`
      CREATE TABLE registry_migrations (name TEXT PRIMARY KEY NOT NULL) STRICT;
      INSERT INTO registry_migrations VALUES ('001-template-registry.sql');
      INSERT INTO template_categories (slug, name) VALUES ('wedding', 'Wedding');
      INSERT INTO templates (id, category_id, price_minor) VALUES ('example', 'wedding', 100);
    `)
    const insert = db.prepare(`INSERT INTO template_versions
      (template_id, version, manifest_json, schema_json, defaults_json, preview_path, published_path, checksum)
      VALUES ('example', ?, '{"name":"Example"}', ?, ?, 'preview', 'published', ?)`)
    for (const [version, field] of [['1.0.0', 'title'], ['2.0.0', 'name']]) {
      const schema = {
        $schema: 'https://json-schema.org/draft/2020-12/schema', type: 'object',
        required: [field], additionalProperties: false,
        properties: { [field]: { type: 'string', 'x-ui-widget': 'text' } },
      }
      insert.run(version, JSON.stringify(schema), JSON.stringify({ [field]: version }), 'a'.repeat(64))
    }
  })
  return options
}

test('migration upgrades a populated registry, reruns safely and restores from a closed database copy', (t) => {
  const options = legacyRegistry(t)
  const { databasePath } = options
  const backup = databasePath + '.backup'
  const restored = databasePath + '.restored'
  const versions = (path) => inspect(path, (db) => db.prepare('SELECT * FROM template_versions ORDER BY release_order').all())
  const original = versions(databasePath)
  copyFileSync(databasePath, backup)
  openTemplateRegistry(options).close()
  copyFileSync(backup, restored)
  for (const path of [databasePath, restored]) {
    const registry = openTemplateRegistry({ ...options, databasePath: path })
    try {
      assert.equal(registry.listPublicTemplates()[0].version, '2.0.0')
    } finally { registry.close() }
    assert.deepEqual(versions(path), original)
    inspect(path, (db) => {
      assert.equal(db.prepare('SELECT count(*) AS n FROM registry_migrations').get().n, 2)
      assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok')
      assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), [])
    })
  }
})

test('failure part way through 002 rolls back schema and migration record, then retry succeeds', (t) => {
  const options = legacyRegistry(t)
  inspect(options.databasePath, (db) => db.exec('CREATE TABLE invitation_drafts (stub TEXT)'))
  assert.throws(() => openTemplateRegistry(options), /invitation_drafts already exists/)
  inspect(options.databasePath, (db) => {
    assert.equal(db.prepare("SELECT name FROM sqlite_schema WHERE name IN ('users','invitations')").get(), undefined)
    assert.equal(db.prepare('SELECT count(*) AS n FROM registry_migrations').get().n, 1)
    assert.equal(db.prepare('SELECT count(*) AS n FROM template_versions').get().n, 2)
    db.exec('DROP TABLE invitation_drafts')
  })
  openTemplateRegistry(options).close()
})

test('owner and pinned version must exist and active snapshots belong to the same invitation', (t) => {
  const options = legacyRegistry(t)
  openTemplateRegistry(options).close()
  inspect(options.databasePath, (db) => {
    const insert = db.prepare(`INSERT INTO invitations (id, owner_id, title, template_id, template_version)
      VALUES (?, 'owner', 'Title', 'example', ?)`)
    assert.throws(() => insert.run('one', '1.0.0'), /FOREIGN KEY/)
    db.exec("INSERT INTO users (id) VALUES ('owner')")
    assert.throws(() => insert.run('one', '3.0.0'), /FOREIGN KEY/)
    insert.run('one', '1.0.0')
    insert.run('two', '2.0.0')
    assert.throws(() => db.exec("UPDATE invitations SET template_version = '2.0.0'"), /pinned/)
    assert.throws(() => db.exec("INSERT OR REPLACE INTO invitations SELECT * FROM invitations"), /already exists/)
    assert.throws(() => db.exec("INSERT INTO invitation_drafts (invitation_id,data_json) VALUES ('one','bad')"), /CHECK/)
    db.exec(`INSERT INTO invitation_publications (invitation_id, revision, protocol_version, data_json)
      VALUES ('one', 1, 1, '{}')`)
    assert.throws(() => db.exec("INSERT INTO active_publications VALUES ('two', 1)"), /FOREIGN KEY/)
    db.exec("INSERT INTO active_publications VALUES ('one', 1)")
    assert.throws(() => db.exec('UPDATE invitation_publications SET revision = 2'), /immutable/)
    assert.throws(() => db.exec('INSERT OR REPLACE INTO invitation_publications SELECT * FROM invitation_publications'), /already exists/)
    db.exec('DELETE FROM active_publications')
    assert.throws(() => db.exec('DELETE FROM invitation_publications'), /immutable/)
  })
})

const invitation = { ownerId: 'owner', title: 'Private event', templateId: 'example', templateVersion: '1.0.0' }

function setupDrafts(t) {
  const connections = []
  const options = legacyRegistry(t, connections)
  function connect() {
    const registry = openTemplateRegistry(options)
    connections.push(registry)
    return registry
  }
  const registry = connect()
  inspect(options.databasePath, (db) => db.exec("INSERT INTO users (id) VALUES ('owner')"))
  return { options, registry, drafts: registry.drafts, connect }
}

test('two connections edit the same revision, first write survives conflict and process restart', (t) => {
  const { options, drafts, connect } = setupDrafts(t)
  const other = connect()
  const draft = drafts.create(invitation)
  assert.deepEqual(draft, { ...invitation, id: draft.id, revision: 1, data: { title: '1.0.0' } })
  const stale = other.drafts.read(draft.id)
  const data = { title: 'First edit' }
  const saved = drafts.save(draft.id, { expectedRevision: draft.revision, data })
  assert.deepEqual(saved, { ...draft, revision: 2, data })
  assert.throws(() => other.drafts.save(draft.id, {
    expectedRevision: stale.revision, data: { title: 'Second edit' },
  }), { code: 'DRAFT_CONFLICT' })
  assert.deepEqual(other.drafts.read(draft.id), saved)
  const moduleUrl = new URL('./template-registry.mjs', import.meta.url)
  const result = execFileSync(process.execPath, ['--input-type=module', '-e', `
    import { openTemplateRegistry } from '${moduleUrl.href}'
    const registry = openTemplateRegistry(JSON.parse(process.argv[1]))
    console.log(JSON.stringify(registry.drafts.read(process.argv[2])))
    registry.close()
  `, JSON.stringify(options), draft.id], { encoding: 'utf8' })
  assert.deepEqual(JSON.parse(result), saved)
})

test('schema and defaults follow the pinned release and invalid writes preserve the entire draft', (t) => {
  const { drafts } = setupDrafts(t)
  const first = drafts.create(invitation)
  const second = drafts.create({ ...invitation, templateVersion: '2.0.0' })
  assert.deepEqual(second.data, { name: '2.0.0' })
  const cycle = {}
  cycle.title = cycle
  for (const data of [second.data, {}, { title: 5 }, { title: 'ok', extra: true }, { title: undefined }, cycle]) {
    assert.throws(() => drafts.save(first.id, { expectedRevision: 1, data }), { code: 'INVALID_DRAFT' })
  }
  assert.throws(() => drafts.save(first.id, { expectedRevision: '1', data: first.data }), { code: 'INVALID_REVISION' })
  assert.throws(() => drafts.save('missing', { expectedRevision: 1, data: first.data }), { code: 'DRAFT_NOT_FOUND' })
  assert.equal(drafts.read('missing'), null)
  assert.deepEqual(drafts.read(first.id), first)
  assert.deepEqual(drafts.read(second.id), second)
})

test('creation rejects missing references and rolls back an interrupted draft insert', (t) => {
  const { drafts, options } = setupDrafts(t)
  assert.throws(() => drafts.create({ ...invitation, ownerId: 'missing' }), /FOREIGN KEY/)
  assert.throws(() => drafts.create({ ...invitation, templateVersion: '9.0.0' }), { code: 'TEMPLATE_VERSION_NOT_FOUND' })
  inspect(options.databasePath, (db) => {
    const insert = db.prepare(`INSERT INTO template_versions
      (template_id, version, manifest_json, schema_json, defaults_json, preview_path, published_path, checksum)
      SELECT template_id, ?, manifest_json, ?, '{}', preview_path, published_path, checksum
      FROM template_versions WHERE template_id = 'example' AND version = '1.0.0'`)
    insert.run('3.0.0', '{}')
    insert.run('4.0.0', JSON.stringify({
      $schema: 'https://json-schema.org/draft/2020-12/schema', type: 'string',
    }))
  })
  assert.throws(() => drafts.create({ ...invitation, templateVersion: '3.0.0' }), /must declare JSON Schema/)
  assert.throws(() => drafts.create({ ...invitation, templateVersion: '4.0.0' }), { code: 'INVALID_DRAFT' })
  inspect(options.databasePath, (db) => db.exec(`CREATE TRIGGER stop_insert BEFORE INSERT ON invitation_drafts
    BEGIN SELECT RAISE(ABORT, 'interrupted'); END`))
  assert.throws(() => drafts.create(invitation), /interrupted/)
  inspect(options.databasePath, (db) => {
    assert.equal(db.prepare('SELECT count(*) AS n FROM invitations').get().n, 0)
    assert.equal(db.prepare('SELECT count(*) AS n FROM invitation_drafts').get().n, 0)
  })
})

test('WeddingInvite saves nested data without changing a snapshot or exposing a draft via HTTP', async (t) => {
  const { drafts, registry, options } = setupDrafts(t)
  const wedding = new URL('../../templates/wedding/wedding-invite/', import.meta.url)
  const metadata = (name) => readFileSync(new URL(name + '.json', wedding), 'utf8')
  const { id, version } = JSON.parse(metadata('manifest'))
  inspect(options.databasePath, (db) => {
    db.prepare("INSERT INTO templates (id, category_id, price_minor) VALUES (?, 'wedding', 0)").run(id)
    db.prepare(`INSERT INTO template_versions
      (template_id, version, manifest_json, schema_json, defaults_json, preview_path, published_path, checksum)
      VALUES (?, ?, ?, ?, ?, 'preview', 'published', ?)`)
      .run(id, version, metadata('manifest'), metadata('schema'), metadata('defaults'), 'b'.repeat(64))
  })
  const draft = drafts.create({ ...invitation, templateId: id, templateVersion: version })
  const initial = JSON.parse(metadata('defaults'))
  assert.deepEqual(draft.data, initial)
  inspect(options.databasePath, (db) => db.prepare(`INSERT INTO invitation_publications
    (invitation_id, revision, protocol_version, data_json) VALUES (?, 1, 1, ?)`).run(draft.id, JSON.stringify(initial)))
  draft.data.event.title = 'Private title'
  drafts.save(draft.id, { expectedRevision: 1, data: draft.data })
  assert.deepEqual(drafts.read(draft.id).data, draft.data)
  inspect(options.databasePath, (db) => {
    const row = db.prepare('SELECT data_json FROM invitation_publications WHERE invitation_id = ?').get(draft.id)
    assert.deepEqual(JSON.parse(row.data_json), initial)
  })
  const server = createApiServer({ registry })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise((resolve) => server.close(resolve)))
  const base = `http://127.0.0.1:${server.address().port}`
  for (const method of ['GET', 'PUT']) {
    assert.equal((await fetch(base + '/api/invitations/' + draft.id + '/draft', { method })).status, 404)
  }
  const catalog = await fetch(base + '/api/templates')
  assert.equal(catalog.status, 200)
  assert.doesNotMatch(await catalog.text(), /Private title|Private event|ownerId|data_json/)
})
