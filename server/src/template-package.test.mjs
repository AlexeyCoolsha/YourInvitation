import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { linkSync, mkdirSync, mkdtempSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { inspectTemplatePackage } from './template-package.mjs'

const manifest = { id: 'my-template', category: 'party', name: 'Праздник', version: '1.2.3-rc.1+build.2', protocolVersion: 1, entry: 'index.html', cover: 'images/cover.svg' }
const schema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  type: 'object', additionalProperties: false, required: ['title'],
  properties: { title: { $ref: '#/$defs/title' } },
  $defs: { title: { type: 'string', minLength: 1, default: 'Example', 'x-ui-widget': 'text' } },
}
const defaults = { title: 'Праздник' }
const html = '<!doctype html><html><head><LINK href=./assets/index-A.css rel="stylesheet"><script type="module" SRC = \'./assets/index-B.js\'></script></head><body></body></html>'
const assets = [
  ['index.html', html],
  ['images/cover.svg', '<svg xmlns="http://www.w3.org/2000/svg"/>'],
  ['assets/index-A.css', 'p { color: red }'],
  ['assets/index-B.js', 'document.title = "test"'],
  ['assets/nested/photo-9.webp', Buffer.from([0x00, 0xff, 0xfe, 0x80])],
  ['licenses/Forum-LICENSE.txt', 'Font license'],
]
const metadata = [['manifest.json', manifest], ['schema.json', schema], ['defaults.json', defaults]]
const local = { requireChecksum: false }
const metadataOnly = { requireChecksum: false, requireArtifacts: false }
const hash = (value) => createHash('sha256').update(value).digest('hex')

function fixture(t, { reverse = false, builds = true } = {}) {
  const root = mkdtempSync(path.join(realpathSync.native(tmpdir()), 'template-package-'))
  t.after(() => rmSync(root, { force: true, recursive: true }))
  const write = (filename, content) => {
    const output = path.join(root, filename)
    mkdirSync(path.dirname(output), { recursive: true })
    writeFileSync(output, content)
  }
  const writeJson = (filename, data) => write(filename, JSON.stringify(data))
  const entries = metadata.map(([name, data]) => [name, JSON.stringify(data)])
  if (builds) for (const target of ['preview', 'published']) {
    for (const [filename, content] of assets) entries.push([`dist-${target}/${filename}`, content])
  }
  for (const [filename, content] of reverse ? [...entries].reverse() : entries) write(filename, content)
  return { root, entries, write, writeJson, inspect: (options) => inspectTemplatePackage(root, options) }
}

test('inspect both targets and return exact independent staging bytes in canonical order', (t) => {
  const { entries, write, inspect } = fixture(t)
  const byName = new Map(entries)
  const expected = hash(JSON.stringify([...byName.keys()].sort().map((name) => [name, hash(byName.get(name))])))
  assert.throws(() => inspect(), /Missing checksum\.txt/)
  const release = inspect(local)
  assert.deepEqual({ manifest: release.manifest, schema: release.schema, defaults: release.defaults }, { manifest, schema, defaults })
  assert.equal(release.checksum, expected)
  assert.equal(fixture(t, { reverse: true }).inspect(local).checksum, expected)
  write('checksum.txt', `${expected}\r\n`)
  assert.equal(inspect().checksum, expected)
  const keys = assets.map(([name]) => name).sort()
  assert.deepEqual(release.files.map(({ target, relativePath }) => [target, relativePath]), ['preview', 'published'].flatMap(
    (target) => keys.map((relativePath) => [target, relativePath]),
  ))
  write('dist-preview/assets/nested/photo-9.webp', Buffer.from([1, 2, 3]))
  assert.deepEqual(release.files.find((file) => file.target === 'preview' && file.relativePath.endsWith('.webp')).content, assets[4][1])
  assert.throws(() => inspect(local), /checksum mismatch/)
})

test('checksum covers byte-level changes in each artifact and each metadata file', (t) => {
  for (const filename of ['manifest.json', 'defaults.json', 'schema.json', 'dist-preview/assets/index-B.js', 'dist-published/assets/index-B.js']) {
    const { entries, write, inspect } = fixture(t)
    write('checksum.txt', inspect(local).checksum)
    write(filename, `${entries.find(([name]) => name === filename)[1]}\n`)
    assert.throws(() => inspect(), /checksum mismatch/, filename)
  }
  const { write, inspect } = fixture(t)
  for (const malformed of ['a'.repeat(63), 'F'.repeat(64), `${'f'.repeat(64)}\n\n`, Buffer.alloc(64, 0xe6)]) {
    write('checksum.txt', malformed)
    assert.throws(() => inspect(local), /(?:Invalid checksum\.txt|size limit)/)
  }
})

test('metadata-only inspection is explicit; artifact mode needs both builds and their entry and cover', (t) => {
  const metadataFixture = fixture(t, { builds: false })
  assert.deepEqual(metadataFixture.inspect(metadataOnly), { manifest, schema, defaults, checksum: null, files: [] })
  assert.throws(() => metadataFixture.inspect({ requireArtifacts: false }), /requires both/)
  assert.throws(() => metadataFixture.inspect(local), /dist-preview/)
  for (const filename of ['dist-published', 'dist-preview/index.html', 'dist-published/images/cover.svg']) {
    const { root, inspect } = fixture(t)
    rmSync(path.join(root, filename), { recursive: true })
    assert.throws(() => inspect(local), /(?:dist-published|artifact resource)/, filename)
  }
})

test('canonical manifest cannot be replaced by a package-provided schema', (t) => {
  const { writeJson, inspect } = fixture(t, { builds: false })
  writeJson('manifest.schema.json', {})
  for (const patch of [
    { protocolVersion: 2 }, { id: 'Bad Id' }, { category: 'a/b' }, { version: '1.0' }, { entry: 'elsewhere.html' }, { extra: 'unexpected' },
    ...['../cover.svg', 'https://example.invalid/cover.svg', '/cover.svg', 'a\\cover.svg', '%2e%2e/cover.svg', 'cover.svg?x=1', 'cover.svg#x', 'con/cover.svg'].map((cover) => ({ cover })),
  ]) {
    writeJson('manifest.json', { ...manifest, ...patch })
    assert.throws(() => inspect(metadataOnly), /manifest\.json/)
  }
})

test('schema, defaults and widget annotations match strict synchronous Draft 2020-12', (t) => {
  const { write, writeJson, inspect } = fixture(t, { builds: false })
  for (const value of [{}, { title: 42 }, { title: 'ok', extra: true }]) {
    writeJson('defaults.json', value)
    assert.throws(() => inspect(metadataOnly), /Invalid defaults\.json/)
  }
  write('defaults.json', '{"title":1e9999}')
  assert.throws(() => inspect(metadataOnly), /JSON limits/)
  write('defaults.json', Buffer.from([0x7b, 0xff, 0x7d]))
  assert.throws(() => inspect(metadataOnly), /Invalid UTF-8 JSON/)
  writeJson('defaults.json', defaults)
  for (const [value, error] of [
    [{ ...schema, $schema: 'http://json-schema.org/draft-07/schema#' }, /Draft 2020-12/],
    [{ ...schema, $schema: undefined }, /Draft 2020-12/],
    [{ ...schema, minLength: 'bad' }, /Invalid schema\.json/],
    [{ ...schema, $async: true }, /synchronous/],
    [{ ...schema, $defs: { ...schema.$defs, unused: { $ref: 'https://example.invalid/remote' } } }, /local fragment/],
    [{ ...schema, $defs: { ...schema.$defs, title: { type: 'string', 'x-ui-widget': 'bogus' } } }, /Invalid schema\.json/],
    [{ ...schema, $defs: {} }, /Invalid schema\.json/],
  ]) {
    writeJson('schema.json', value)
    assert.throws(() => inspect(metadataOnly), error)
  }
  writeJson('schema.json', { ...schema, $defs: { ...schema.$defs, unused: { const: { $ref: 'ordinary application data' } } } })
  assert.deepEqual(inspect(metadataOnly).defaults, defaults)
})

test('reject unexpected artifact file classes and unsafe names', (t) => {
  for (const filename of ['invitation.json', 'assets/index.js.map', 'assets/pkg.json', 'assets/.env', 'assets/src/input.js',
    'assets/logo.svg.zip', 'notes.txt', 'other/second.html', 'assets/a%2fb.js', 'assets/CON.js']) {
    if (process.platform === 'win32' && filename.endsWith('/CON.js')) continue
    const { write, inspect } = fixture(t)
    write(`dist-published/${filename}`, 'unexpected')
    assert.throws(() => inspect(local), /(?:Unexpected artifact file|Unsafe or ambiguous artifact path)/, filename)
  }
  const { write, inspect } = fixture(t)
  write('dist-preview/assets/index-B.js', '//# sourceMappingURL=data:application/json;base64,e30=')
  assert.throws(() => inspect(local), /Sourcemap directive/)
})

test('entry references are exact local packaged resources, including quoted and unquoted attributes', (t) => {
  for (const reference of ['./assets/missing.js', './assets/../assets/index-B.js', './assets/%69ndex-B.js',
    'https://example.invalid/assets/index-B.js', '//example.invalid/index.js', './assets/index-B.js?x=1', './assets/index-b.js']) {
    const { write, inspect } = fixture(t)
    write('dist-preview/index.html', html.replace('./assets/index-B.js', reference))
    assert.throws(() => inspect(local), /Invalid entry resource/, reference)
  }
  const { write, inspect } = fixture(t)
  write('dist-preview/index.html', html.replace('<head>', '<head><base href="./">'))
  assert.throws(() => inspect(local), /base element/)
  write('dist-preview/index.html', '<p>text only</p>')
  assert.throws(() => inspect(local), /local JavaScript/)
})

function makeLink(t, from, to, directory) {
  try {
    symlinkSync(from, to, directory ? (process.platform === 'win32' ? 'junction' : 'dir') : 'file')
    return true
  } catch (error) {
    if (!['EPERM', 'EACCES', 'ENOSYS'].includes(error.code)) throw error
    t.skip(`Cannot create test symlink: ${error.code}`)
    return false
  }
}

test('reject a linked parent, a linked package and a linked build or nested artifact directory', (t) => {
  const outside = fixture(t)
  const { root, inspect } = fixture(t)
  const alias = path.join(root, 'alias')
  if (!makeLink(t, outside.root, alias, true)) return
  assert.throws(() => inspectTemplatePackage(alias, local), /symlinks are forbidden/)
  assert.throws(() => inspectTemplatePackage(path.join(alias, 'dist-preview'), local), /symlinks are forbidden/)
  assert.throws(() => inspectTemplatePackage(`${alias}${path.sep}..`, local), /Invalid template package directory/)
  const nested = path.join(root, 'dist-preview', 'assets', 'linked')
  if (!makeLink(t, path.join(outside.root, 'dist-preview', 'assets'), nested, true)) return
  assert.throws(() => inspect(local), /symlinks are forbidden/)
  const another = fixture(t)
  const build = path.join(another.root, 'dist-published')
  renameSync(build, path.join(another.root, 'moved-build'))
  if (!makeLink(t, path.join(outside.root, 'dist-published'), build, true)) return
  assert.throws(() => another.inspect(local), /symlinks are forbidden/)
})

test('reject symlinked metadata, cover and sidecar, even if the linked bytes are valid', (t) => {
  const outside = fixture(t)
  outside.write('checksum.txt', outside.inspect(local).checksum)
  for (const filename of ['schema.json', 'dist-preview/images/cover.svg', 'checksum.txt']) {
    const { root, inspect } = fixture(t)
    const link = path.join(root, filename)
    rmSync(link, { force: true })
    if (!makeLink(t, path.join(outside.root, filename), link, false)) return
    assert.throws(() => inspect(local), /links are forbidden/)
  }
})

test('hardlinks cannot supply metadata, cover or sidecar', (t) => {
  const outside = fixture(t)
  outside.write('checksum.txt', outside.inspect(local).checksum)
  for (const filename of ['schema.json', 'dist-preview/images/cover.svg', 'checksum.txt']) {
    const { root, inspect } = fixture(t)
    const link = path.join(root, filename)
    rmSync(link, { force: true })
    linkSync(path.join(outside.root, filename), link)
    assert.throws(() => inspect(local), /links are forbidden/)
  }
})
