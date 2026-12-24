import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { createPreviewServer } from './preview.js'
import { createApiServer } from './http.js'
import { openTemplateRegistry } from './template-registry.mjs'

function fixture(t) {
  const root = mkdtempSync(join(realpathSync.native(tmpdir()), 'invitation-registry-'))
  const databasePath = join(root, 'registry.sqlite')
  const artifactRoot = join(root, 'artifacts')
  const registry = openTemplateRegistry({ databasePath, artifactRoot })
  t.after(() => {
    registry.close()
    rmSync(root, { recursive: true, force: true })
  })
  function release({ id = 'example', category = 'source', version = '1.0.0', name = 'Example' } = {}) {
    const directory = mkdtempSync(join(root, 'package-'))
    const manifest = { id, category, name, version, protocolVersion: 1, entry: 'index.html', cover: 'cover.svg' }
    const schema = { $schema: 'https://json-schema.org/draft/2020-12/schema', type: 'object' }
    for (const [file, value] of Object.entries({ manifest, schema, defaults: {} })) {
      writeFileSync(join(directory, `${file}.json`), JSON.stringify(value))
    }
    for (const target of ['preview', 'published']) {
      const output = join(directory, `dist-${target}`)
      mkdirSync(join(output, 'assets'), { recursive: true })
      writeFileSync(join(output, 'index.html'), '<script type="module" src="./assets/main.js"></script>')
      writeFileSync(join(output, 'assets', 'main.js'), `// ${target}`)
      writeFileSync(join(output, 'cover.svg'), '<svg/>')
    }
    return directory
  }
  return { root, databasePath, artifactRoot, registry, release }
}

const source = { requireChecksum: false }

function examine(databasePath, work) {
  const db = new DatabaseSync(databasePath)
  db.exec('PRAGMA foreign_keys = ON')
  try { return work(db) } finally { db.close() }
}

test('migration persists data; global IDs, private snapshots and immutable versions survive reopen', (t) => {
  const { databasePath, artifactRoot, registry, release } = fixture(t)
  const category = { slug: 'dynamic', name: 'Dynamic', description: 'No enum', sortOrder: -1, isActive: true }
  assert.deepEqual(registry.createCategory(category), category)
  assert.deepEqual(registry.createCategory(category), category)
  assert.throws(() => registry.createCategory({ ...category, name: 'Different' }), /already exists/)
  registry.createCategory({ slug: 'other', name: 'Other' })
  const directory = release()
  const first = registry.registerPackage(directory, { ...source, category: 'dynamic', priceMinor: 12500 })
  assert.equal(first.status, 'registered')
  assert.match(first.checksum, /^[a-f0-9]{64}$/)
  assert.deepEqual(registry.registerPackage(directory, source), { ...first, status: 'unchanged' })
  assert.throws(() => registry.registerPackage(directory, { ...source, category: 'other' }), /different catalog metadata/)
  assert.throws(() => registry.registerPackage(release({ name: 'Changed' }), source), /Version conflict/)
  assert.equal(registry.registerPackage(release({ category: 'moved-source', version: '1.1.0' }), source).category, 'dynamic')
  assert.equal(registry.registerPackage(directory, source).status, 'unchanged')
  assert.equal(registry.listTemplates({ category: 'other' }).length, 0)

  const reopened = openTemplateRegistry({ databasePath, artifactRoot })
  try {
    assert.deepEqual(reopened.listPublicTemplates(), [{ id: 'example', category: 'dynamic', version: '1.1.0',
      name: 'Example', priceMinor: 12500, isActive: true }])
    assert.deepEqual(reopened.listPublicCategories().map(({ slug }) => slug), ['dynamic', 'other'])
  } finally { reopened.close() }
  examine(databasePath, (db) => {
    const versions = db.prepare('SELECT * FROM template_versions ORDER BY release_order').all()
    assert.equal(versions.length, 2)
    assert.deepEqual(JSON.parse(versions[0].defaults_json), {})
    assert.equal(JSON.parse(versions[0].manifest_json).category, 'source')
    assert.match(JSON.parse(versions[0].schema_json).$schema, /2020-12/)
    assert.equal(readFileSync(join(artifactRoot, versions[0].published_path, 'assets', 'main.js'), 'utf8'), '// published')
    assert.equal(readFileSync(join(artifactRoot, versions[0].preview_path, 'assets', 'main.js'), 'utf8'), '// preview')
    assert.throws(() => db.exec('UPDATE template_versions SET checksum = checksum'), /immutable/)
    assert.throws(() => db.exec('DELETE FROM template_versions'), /immutable/)
    assert.throws(() => db.exec('INSERT OR REPLACE INTO template_versions SELECT * FROM template_versions'), /immutable/)
    assert.throws(() => db.exec("INSERT INTO templates VALUES ('orphan', 'nonexistent', 0, 1)"), /FOREIGN KEY/)
    assert.equal(db.prepare('SELECT count(*) AS count FROM registry_migrations').get().count, 1)
  })
  assert.equal(readdirSync(join(artifactRoot, 'example')).length, 2)
})

test('compensates a DB error after artifact installation; retry succeeds', (t) => {
  const { databasePath, artifactRoot, registry, release } = fixture(t)
  registry.createCategory({ slug: 'source', name: 'Source' })
  examine(databasePath, (db) => db.exec(`CREATE TRIGGER reject_release BEFORE INSERT ON template_versions
    BEGIN SELECT RAISE(ABORT, 'simulated failure'); END`))
  const directory = release()
  assert.throws(() => registry.registerPackage(directory, source), /simulated failure/)
  examine(databasePath, (db) => {
    assert.equal(db.prepare('SELECT count(*) AS count FROM templates').get().count, 0)
    assert.equal(db.prepare('SELECT count(*) AS count FROM template_versions').get().count, 0)
    db.exec('DROP TRIGGER reject_release')
  })
  assert.deepEqual(readdirSync(join(artifactRoot, 'example')), [])
  assert.deepEqual(readdirSync(artifactRoot), ['example'])
  const result = registry.registerPackage(directory, source)
  assert.equal(result.status, 'registered')
  assert.deepEqual(readdirSync(join(artifactRoot, 'example')), [result.checksum])
  writeFileSync(join(artifactRoot, 'example', result.checksum, 'preview', 'assets', 'main.js'), '// tampered')
  assert.throws(() => registry.registerPackage(directory, source), /Stored artifacts differ/)
})

test('rejects unknown categories, client output locations and junctions in the store', (t) => {
  const { root, registry, artifactRoot, release } = fixture(t)
  const directory = release()
  assert.throws(() => registry.registerPackage(directory, source), /Unknown template category/)
  assert.throws(() => registry.createCategory({ slug: '../outside', name: 'Invalid' }), /slug/)
  const publicStorage = openTemplateRegistry({ databasePath: ':memory:', artifactRoot: 'client/public/forbidden' })
  t.after(() => publicStorage.close())
  publicStorage.createCategory({ slug: 'source', name: 'Source' })
  assert.throws(() => publicStorage.registerPackage(directory, source), /outside client/)

  registry.createCategory({ slug: 'source', name: 'Source' })
  mkdirSync(artifactRoot)
  const elsewhere = join(root, 'elsewhere')
  mkdirSync(elsewhere)
  symlinkSync(elsewhere, join(artifactRoot, 'example'), process.platform === 'win32' ? 'junction' : 'dir')
  assert.throws(() => registry.registerPackage(directory, source), /symlink/)
  assert.deepEqual(readdirSync(elsewhere), [])
  assert.deepEqual(registry.listTemplates(), [])
})

test('public HTTP lists dynamic active categories/templates; never serves files or accepts writes', async (t) => {
  const { registry, release } = fixture(t)
  registry.createCategory({ slug: 'source', name: 'Source' })
  registry.createCategory({ slug: 'new-category', name: 'New', sortOrder: -5 })
  registry.createCategory({ slug: 'hidden', name: 'Hidden', isActive: false })
  registry.registerPackage(release(), { ...source, category: 'new-category' })
  registry.registerPackage(release({ id: 'inactive' }), { ...source, isActive: false })
  registry.registerPackage(release({ id: 'hidden-category', category: 'hidden' }), source)

  const server = createApiServer({ registry })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise((resolve) => server.close(resolve)))
  const base = `http://127.0.0.1:${server.address().port}`
  const categories = await fetch(`${base}/api/template-categories`)
  assert.equal(categories.status, 200)
  assert.deepEqual((await categories.json()).categories.map(({ slug }) => slug), ['new-category', 'source'])
  const templates = await fetch(`${base}/api/templates`)
  assert.equal(templates.status, 200)
  assert.deepEqual(await templates.json(), { templates: [{ id: 'example', category: 'new-category', version: '1.0.0',
    name: 'Example', priceMinor: 0, isActive: true }] })
  for (const route of ['/api/templates', '/api/template-categories']) {
    const post = await fetch(`${base}${route}`, { method: 'POST' })
    assert.equal(post.status, 405)
    assert.equal(post.headers.get('allow'), 'GET, HEAD')
    const head = await fetch(`${base}${route}`, { method: 'HEAD' })
    assert.equal(head.status, 200)
    assert.equal(await head.text(), '')
  }
  assert.equal((await fetch(`${base}/api/templates/register`, { method: 'POST' })).status, 404)
  assert.equal((await fetch(`${base}/storage/artifacts/example/preview/index.html`)).status, 404)
})

test('versioned preview origin serves only active preview files and works after live registration', async (t) => {
  const { registry, release } = fixture(t)
  async function listen(server) {
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    t.after(() => new Promise(resolve => server.close(resolve)))
    return `http://127.0.0.1:${server.address().port}`
  }
  const previewOrigin = await listen(createPreviewServer(registry))
  const api = await listen(createApiServer({ registry, previewOrigin }))
  registry.createCategory({ slug: 'source', name: 'Source' })
  registry.registerPackage(release(), source)
  registry.registerPackage(release({ id: 'disabled' }), { ...source, isActive: false })
  const list = async () => (await (await fetch(api + '/api/templates')).json()).templates
  const [item] = await list()
  const url = previewOrigin + '/preview/example/1.0.0/'
  assert.equal(item.previewUrl, url)
  assert.equal(item.coverUrl, url + 'cover.svg')
  assert.equal((await fetch(item.coverUrl)).headers.get('content-type'), 'image/svg+xml')
  assert.match(await (await fetch(url)).text(), /main.js/)
  assert.equal(await (await fetch(url + 'assets/main.js?v=1')).text(), '// preview')
  assert.equal((await fetch(url, { method: 'HEAD' })).status, 200)
  assert.equal((await fetch(url, { method: 'POST' })).status, 405)
  for (const path of ['manifest.json', 'defaults.json', 'assets/', 'assets/%2e%2e%2fpublished/index.html',
    '../../disabled/1.0.0/', '../2.0.0/', '../../../api/templates', '../../../published/example/1.0.0/']) {
    assert.equal((await fetch(new URL(path, url))).status, 404, path)
  }
  registry.registerPackage(release({ version: '2.0.0+build' }), source)
  assert.equal((await list())[0].previewUrl, previewOrigin + '/preview/example/2.0.0+build/')
  assert.equal((await fetch(url)).status, 200)
})
