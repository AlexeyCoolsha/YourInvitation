import assert from 'node:assert/strict'
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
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

function legacyRegistry(t) {
  const root = mkdtempSync(join(tmpdir(), 'invitations-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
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
