import assert from 'node:assert/strict'
import { access, mkdir, mkdtemp, readFile, realpath, rm, rmdir, symlink, unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { runTemplateCli } from './template-cli.mjs'

const manifest = { id: 'my-invite', category: 'party', version: '1.2.3' }
const source = `${manifest.category}/${manifest.id}`

async function temporaryRepo(t) {
  const root = await mkdtemp(join(await realpath(tmpdir()), 'template-cli-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  return root
}

async function fixtureSource(t) {
  const root = await temporaryRepo(t)
  const target = join(root, 'templates', ...source.split('/'))
  await mkdir(target, { recursive: true })
  await writeFile(join(target, 'manifest.json'), JSON.stringify(manifest))
  await writeFile(join(target, 'package.json'), JSON.stringify({ name: manifest.id, version: manifest.version }))
  return { root, target }
}

function observedCli(context = {}, registryMethods = {}) {
  const calls = []
  const cli = (...args) => runTemplateCli(args, {
    root: context.root,
    cwd: context.cwd,
    async runNpm(args, cwd) { calls.push(['npm', args, cwd]) },
    async inspectPackage(path, options) {
      calls.push(['inspect', path, options])
      return { manifest, checksum: 'computed-digest' }
    },
    openRegistry() {
      calls.push(['open'])
      return { close() { calls.push(['close']) }, ...registryMethods }
    },
    print(value) { calls.push(['print', value]) },
    ...context,
  })
  return { cli, calls }
}

test('scaffold retains dotfiles, configures identity/SDK and refreshes the lockfile without installing or running lifecycle hooks', async (t) => {
  const root = await temporaryRepo(t)
  const scaffold = join(root, 'scaffolds', 'template')
  const sdkName = '@your-invitation/template-sdk'
  await mkdir(join(root, 'packages', 'template-sdk'), { recursive: true })
  await mkdir(scaffold, { recursive: true })
  await writeFile(join(scaffold, 'manifest.json'), JSON.stringify({ ...manifest, id: 'starter', cover: 'cover.svg' }))
  await writeFile(join(scaffold, 'manifest.schema.json'), JSON.stringify({ properties: { version: {
    maxLength: 128, pattern: '^\\d+\\.\\d+\\.\\d+$',
  } } }))
  await writeFile(join(scaffold, 'package.json'), JSON.stringify({ dependencies: { [sdkName]: 'file:old' } }))
  await writeFile(join(scaffold, 'package-lock.json'), JSON.stringify({ packages: {
    'node_modules/@your-invitation/template-sdk': { resolved: 'file:old' },
    'node_modules/other': { version: '2.0.0' },
  } }))
  await writeFile(join(scaffold, '.npmrc'), 'install-links=true\n')
  for (const dir of ['node_modules', 'dist', 'dist-preview', 'dist-published']) {
    await mkdir(join(scaffold, dir))
    await writeFile(join(scaffold, dir, 'not-copied'), 'ignored')
  }
  const lockKey = `node_modules/${sdkName}`
  const sdkReference = 'file:../../../packages/template-sdk'
  const { cli, calls } = observedCli({
    root,
    async runNpm(args, cwd) {
      calls.push(['npm', args, cwd])
      const lockPath = join(cwd, 'package-lock.json')
      const lock = JSON.parse(await readFile(lockPath, 'utf8'))
      assert.equal(lock.packages[lockKey].resolved, sdkReference, 'old SDK lock entry rebased before npm')
      assert.deepEqual(lock.packages['node_modules/other'], { version: '2.0.0' })
      lock.packages[''] = { dependencies: { [sdkName]: sdkReference } }
      await writeFile(lockPath, JSON.stringify({ ...lock, name: manifest.id, version: '2.0.0' }))
    },
  })
  const target = join(root, 'templates', ...source.split('/'))
  await assert.rejects(cli('template:create', source, '--version', 'not-semver'), /SemVer/)
  await cli('template:create', source, '--name', 'My Invitation', '--version', '2.0.0')
  const readJson = async (file) => JSON.parse(await readFile(join(target, file), 'utf8'))
  assert.deepEqual(await readJson('manifest.json'), { ...manifest, version: '2.0.0', cover: 'cover.svg', name: 'My Invitation' })
  assert.deepEqual(await readJson('package.json'), { name: manifest.id, version: '2.0.0', dependencies: { [sdkName]: 'file:../../../packages/template-sdk' } })
  assert.equal(await readFile(join(target, '.npmrc'), 'utf8'), 'install-links=true\n')
  assert.equal((await readJson('package-lock.json')).packages[lockKey].resolved, sdkReference)
  for (const dir of ['node_modules', 'dist', 'dist-preview', 'dist-published']) {
    await assert.rejects(access(join(target, dir)), { code: 'ENOENT' })
  }
  assert.deepEqual(calls, [
    ['npm', ['install', '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund'], target],
    ['print', { category: manifest.category, id: manifest.id, version: '2.0.0', source: `templates/${source}` }],
  ])
  await assert.rejects(cli('template:create', source), { code: 'EEXIST' })
  assert.equal((await readJson('manifest.json')).name, 'My Invitation')
})

test('dev forwards only Vite arguments, validate checks source metadata and npm, build emits the release checksum', async (t) => {
  const { root, target } = await fixtureSource(t)
  const { cli, calls } = observedCli({ root })
  const metadataOptions = { requireChecksum: false, requireArtifacts: false }
  await cli('template:dev', source, '--', '--port', '4180', '--host', '127.0.0.1')
  await cli('template:validate', source)
  await cli('template:build', source)
  assert.deepEqual(calls, [
    ['npm', ['run', 'dev', '--', '--port', '4180', '--host', '127.0.0.1'], target],
    ['inspect', target, metadataOptions],
    ['npm', ['run', 'validate'], target],
    ['print', { id: manifest.id, version: manifest.version }],
    ['inspect', target, metadataOptions],
    ['npm', ['run', 'build'], target],
    ['inspect', target, { requireChecksum: false }],
    ['print', { id: manifest.id, version: manifest.version, checksum: 'computed-digest' }],
  ])
})

test('registration builds trusted sources but never executes external prebuilt packages, and always closes the registry', async (t) => {
  const { root, target } = await fixtureSource(t)
  const { cli, calls } = observedCli({ root, cwd: root }, {
    registerPackage(path, options) {
      calls.push(['register', path, options])
      if (options.requireChecksum) throw new Error('test checksum failure')
      return { status: 'registered' }
    },
  })
  await cli('template:register', source, '--category', 'featured', '--price-minor', '25', '--inactive')
  const external = join(root, 'Some Release')
  await assert.rejects(cli('template:register', '--package', 'Some Release'), /checksum failure/)
  await cli('template:validate', '--package', 'Some Release')
  assert.deepEqual(calls, [
    ['inspect', target, { requireChecksum: false, requireArtifacts: false }],
    ['npm', ['run', 'build'], target],
    ['open'],
    ['register', target, { category: 'featured', priceMinor: 25, isActive: false, requireChecksum: false }],
    ['close'],
    ['print', { status: 'registered' }],
    ['open'],
    ['register', external, { category: undefined, priceMinor: undefined, isActive: undefined, requireChecksum: true }],
    ['close'],
    ['inspect', external, { requireChecksum: true }],
    ['print', { id: manifest.id, version: manifest.version, checksum: 'computed-digest' }],
  ])
})

test('category create/list and filtered template list delegate to the registry', async () => {
  const { cli, calls } = observedCli({}, {
    createCategory(payload) { return payload },
    listCategories() { return [{ slug: 'party' }] },
    listTemplates({ category }) { return [{ category }] },
  })
  await cli('category:create', 'party', '--name', 'Party', '--description', 'An event', '--sort-order=-3', '--active')
  await cli('category:list')
  await cli('template:list', '--category', 'party')
  assert.deepEqual(calls, [
    ['open'], ['close'], ['print', { slug: 'party', name: 'Party', description: 'An event', sortOrder: -3, isActive: true }],
    ['open'], ['close'], ['print', [{ slug: 'party' }]],
    ['open'], ['close'], ['print', [{ category: 'party' }]],
  ])
})

test('rejects invalid selectors and options before opening a registry or spawning npm', async (t) => {
  const { root } = await fixtureSource(t)
  const { cli, calls } = observedCli({ root })
  for (const selector of ['party/../my-invite', 'party\\my-invite', '/party/my-invite', 'party/%2e%2e', 'party/my-invite\n', 'party/nul']) {
    await assert.rejects(cli('template:build', selector), /source|slug/i)
  }
  await assert.rejects(cli('template:register', source, '--package', 'another'), /Incorrect arguments/)
  await assert.rejects(cli('template:validate', '--package', 'release/../another'), /package directory/)
  await assert.rejects(cli('template:register', source, '--price-minor=-1'), /nonnegative/)
  await assert.rejects(cli('template:register', source, '--active', '--inactive'), /Choose either/)
  await assert.rejects(cli('template:list', '--category', 'party', '--category', 'wedding'), /Duplicate option/)
  assert.deepEqual(calls, [])
})

test('rejects mismatched npm identity and directory links before a package lifecycle', async (t) => {
  const { root, target } = await fixtureSource(t)
  const { cli, calls } = observedCli({ root })
  await writeFile(join(target, 'package.json'), JSON.stringify({ name: 'different-id', version: manifest.version }))
  await assert.rejects(cli('template:build', source), /identity/)
  assert.equal(calls.length, 1, 'only metadata checked; no npm execution')
  calls.length = 0

  const destination = join(root, 'outside-templates')
  await mkdir(destination)
  for (const [link, selector, message] of [
    [join(root, 'templates', 'redirected'), 'redirected/my-invite', /not a link/],
    [join(root, 'templates', 'party', 'redirected'), 'party/redirected', /not a link/],
    [join(target, 'dist-preview'), source, /Symbolic links/],
  ]) {
    await symlink(destination, link, 'junction')
    try {
      await assert.rejects(cli('template:build', selector), message)
    } finally {
      await (process.platform === 'win32' ? rmdir : unlink)(link)
    }
  }
  assert.deepEqual(calls, [])
})
