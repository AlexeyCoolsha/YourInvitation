import { spawn } from 'node:child_process'
import { copyFile, lstat, mkdir, readFile, readdir, realpath, rm, stat, writeFile } from 'node:fs/promises'
import { delimiter, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const repositoryRoot = fileURLToPath(new URL('../', import.meta.url))
const sdkName = '@your-invitation/template-sdk'
const string = { type: 'string' }
const boolean = { type: 'boolean' }
const activity = { active: boolean, inactive: boolean }
const commandOptions = {
  'category:create': { name: string, description: string, 'sort-order': string, ...activity },
  'category:list': {},
  'template:create': { name: string, version: string },
  'template:dev': {},
  'template:build': {},
  'template:validate': { package: string },
  'template:register': { package: string, category: string, 'price-minor': string, ...activity },
  'template:list': { category: string },
}
const usage = `Usage (with node scripts/template-cli.mjs; npm aliases need -- before arguments):
  category:create <slug> --name <name> [--description <text>] [--sort-order <n>] [--active | --inactive]
  category:list
  template:create <category>/<id> [--name <name>] [--version <semver>]
  template:dev <category>/<id> [-- <vite arguments>]
  template:build <category>/<id>
  template:validate <category>/<id> | --package <dir>
  template:register <category>/<id> | --package <dir> [--category <slug>] [--price-minor <n>] [--active | --inactive]
  template:list [--category <slug>]

Source commands run trusted local npm scripts. Install source dependencies with npm ci first.
--package inspects a trusted prebuilt release with checksum.txt; it never runs package scripts.`

function slug(value, label) {
  if (!value || value.length > 64 || value !== value.trim() || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) ||
      /^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])$/.test(value)) {
    throw new Error(`${label} must be a portable lowercase slug (up to 64 characters)`)
  }
  return value
}

function parseSource(value) {
  const parts = value?.split('/')
  if (parts?.length !== 2) throw new Error('Expected a source in category/template-id form')
  return { category: slug(parts[0], 'Source category'), id: slug(parts[1], 'Source template ID') }
}

function name(value) {
  if (!value?.trim() || Array.from(value).length > 120) throw new Error('--name must contain 1–120 characters')
  return value
}

function integer(value, option, { min = Number.MIN_SAFE_INTEGER } = {}) {
  if (value === undefined) return undefined
  const n = Number(value)
  if (value !== value.trim() || !/^-?\d+$/.test(value) || !Number.isSafeInteger(n) || n < min) {
    throw new Error(`--${option} must be a ${min === 0 ? 'nonnegative ' : ''}safe integer`)
  }
  return n
}

function activeOption(values) {
  if (values.active && values.inactive) throw new Error('Choose either --active or --inactive')
  return values.active ?? (values.inactive ? false : undefined)
}

function parseCommand(command, args) {
  if (!Object.hasOwn(commandOptions, command)) throw new Error(`Unknown command: ${command}. See --help.`)
  const separator = command === 'template:dev' ? args.indexOf('--') : -1
  const { values, positionals, tokens } = parseArgs({
    args: separator === -1 ? args : args.slice(0, separator),
    options: commandOptions[command],
    allowPositionals: true,
    tokens: true,
  })
  const seen = new Set()
  for (const token of tokens) {
    if (token.kind !== 'option') continue
    if (seen.has(token.name)) throw new Error(`Duplicate option: --${token.name}`)
    seen.add(token.name)
  }
  const isList = command.endsWith(':list')
  const isPackage = values.package !== undefined
  if (isPackage && !values.package.trim()) throw new Error('--package requires a directory')
  if (positionals.length !== (isList || isPackage ? 0 : 1)) {
    throw new Error(`Incorrect arguments for ${command}. See --help.`)
  }
  return { values, target: positionals[0], forwarded: separator === -1 ? [] : args.slice(separator + 1) }
}

async function directory(path, { create = false } = {}) {
  if (create) {
    try {
      await mkdir(path)
    } catch (error) {
      if (error.code !== 'EEXIST') throw error
    }
  }
  const info = await lstat(path)
  if (info.isSymbolicLink() || !info.isDirectory() || await realpath(path) !== path) {
    throw new Error(`Expected a real directory, not a link: ${path}`)
  }
  return info
}

function scaffoldOutput(name) {
  return /^(?:node_modules|dist(?:-.*)?)$/i.test(name)
}

// Preflight before invoking any source lifecycle, including existing dist trees that a build may write.
// Installed dependencies are trusted, but node_modules itself may not be a link. Its internals may
// contain npm-managed links (for example POSIX .bin entries), so do not scan inside that directory.
async function scanTree(path, { copyTo, scaffold = false, sourceRoot = false } = {}) {
  for (const entry of await readdir(path)) {
    if (scaffold && scaffoldOutput(entry)) continue
    const item = join(path, entry)
    const info = await lstat(item)
    if (info.isSymbolicLink() || await realpath(item) !== item) {
      throw new Error(`Symbolic links are not allowed in template sources: ${item}`)
    }
    if (sourceRoot && entry.toLowerCase() === 'node_modules') {
      if (!info.isDirectory()) throw new Error(`Expected dependency directory: ${item}`)
      continue
    }
    const destination = copyTo && join(copyTo, entry)
    if (info.isDirectory()) {
      if (destination) await mkdir(destination)
      await scanTree(item, { copyTo: destination, scaffold })
    } else if (info.isFile()) {
      if (destination) await copyFile(item, destination)
    } else {
      throw new Error(`Unsupported filesystem entry in template sources: ${item}`)
    }
  }
}

async function sourceDirectory(root, source, create = false) {
  const templates = join(root, 'templates')
  await directory(templates, { create })
  const category = join(templates, source.category)
  await directory(category, { create })
  if (create) {
    // Reserve the leaf exclusively; never overwrite a package or follow an existing link.
    await mkdir(join(category, source.id))
  }
  return join(category, source.id)
}

async function readJson(path) {
  return JSON.parse(await readFile(path, 'utf8'))
}

async function writeJson(path, data) {
  await writeFile(path, `${JSON.stringify(data, null, 2)}\n`)
}

async function createSource(root, source, values, runNpm) {
  const scaffolds = join(root, 'scaffolds')
  await directory(scaffolds)
  const scaffold = join(scaffolds, 'template')
  await directory(scaffold)
  await scanTree(scaffold, { scaffold: true })
  const manifest = await readJson(join(scaffold, 'manifest.json'))
  const versionRules = (await readJson(join(scaffold, 'manifest.schema.json'))).properties.version
  const version = values.version ?? manifest.version
  if (version.length > versionRules.maxLength || version !== version.trim() || !new RegExp(versionRules.pattern).test(version)) {
    throw new Error('--version must be a valid SemVer version')
  }
  const displayName = name(values.name ?? source.id)
  const pkg = await readJson(join(scaffold, 'package.json'))
  const packages = join(root, 'packages')
  await directory(packages)
  const sdk = join(packages, 'template-sdk')
  await directory(sdk)
  const target = await sourceDirectory(root, source, true)
  const targetInfo = await directory(target)
  try {
    await scanTree(scaffold, { copyTo: target, scaffold: true })
    await writeJson(join(target, 'manifest.json'), { ...manifest, ...source, name: displayName, version })
    pkg.name = source.id
    pkg.version = version
    const sdkReference = `file:${relative(target, sdk).split(sep).join('/')}`
    pkg.dependencies[sdkName] = sdkReference
    await writeJson(join(target, 'package.json'), pkg)
    const lockPath = join(target, 'package-lock.json')
    const lock = await readJson(lockPath)
    const sdkLockKey = `node_modules/${sdkName}`
    // npm can retain the old resolved path for a same-version file dependency;
    // rebase the scaffold lock's local SDK entry before asking npm to synchronize it.
    if (lock.packages?.[sdkLockKey]) {
      lock.packages[sdkLockKey].resolved = sdkReference
      await writeJson(lockPath, lock)
    }
    await runNpm(['install', '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund'], target)
    const updatedLock = await readJson(lockPath)
    if (updatedLock.name !== source.id || updatedLock.version !== version ||
        updatedLock.packages?.['']?.dependencies?.[sdkName] !== sdkReference ||
        updatedLock.packages?.[sdkLockKey]?.resolved !== sdkReference) {
      throw new Error('npm did not synchronize the template identity and local SDK in package-lock.json')
    }
  } catch (error) {
    // Only remove the directory created by this invocation, and only under unchanged real parents.
    try {
      await sourceDirectory(root, source)
      const current = await directory(target)
      if (current.dev === targetInfo.dev && current.ino === targetInfo.ino) await rm(target, { recursive: true })
    } catch {
      // Do not mask the creation error or try another path.
    }
    throw error
  }
  return { ...source, version, source: `templates/${source.category}/${source.id}` }
}

async function npmInvocation(args) {
  const nodeDir = dirname(process.execPath)
  const npmUnder = (path) => join(path, 'node_modules', 'npm', 'bin', 'npm-cli.js')
  const pathDirs = (process.env.PATH ?? '').split(delimiter).map((path) => path.replace(/^"|"$/g, '')).filter(isAbsolute)
  const candidates = [
    process.env.npm_execpath,
    npmUnder(nodeDir),
    npmUnder(join(nodeDir, '..', 'lib')),
    ...pathDirs.map(npmUnder),
    ...(process.env.APPDATA ? [npmUnder(join(process.env.APPDATA, 'npm'))] : []),
  ]
  for (const candidate of candidates) {
    if (!candidate || !isAbsolute(candidate) || !/[\\/]npm-cli\.js$/i.test(candidate)) continue
    try {
      if ((await stat(candidate)).isFile()) return [process.execPath, [candidate, ...args]]
    } catch (error) {
      if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') throw error
    }
  }
  if (process.platform !== 'win32') return ['npm', args]
  throw new Error('Cannot find npm-cli.js; invoke through the root npm script or install npm with Node.js')
}

async function runNpmProcess(args, cwd) {
  const [file, argv] = await npmInvocation(args)
  await new Promise((resolvePromise, reject) => {
    // Keep diagnostic output visible without mixing npm logs into the CLI's JSON stdout.
    const child = spawn(file, argv, { cwd, stdio: ['inherit', 2, 'inherit'], shell: false })
    child.once('error', reject)
    child.once('close', (code, signal) => {
      if (code === 0) resolvePromise()
      else reject(new Error(`npm ${args.slice(0, 2).join(' ')} failed (${signal ?? `exit ${code}`})`))
    })
  })
}

async function withRegistry(openRegistry, action) {
  const registry = await openRegistry()
  try {
    return await action(registry)
  } finally {
    await registry.close()
  }
}

const inspectSourceOptions = { requireChecksum: false, requireArtifacts: false }
const builtOptions = { requireChecksum: false }

export async function runTemplateCli(args, {
  root = repositoryRoot,
  cwd = process.cwd(),
  runNpm = runNpmProcess,
  inspectPackage = async (...input) => (await import('../server/src/template-package.mjs')).inspectTemplatePackage(...input),
  openRegistry = async () => (await import('../server/postgres/template-registry.mjs')).openTemplateRegistry(),
  print = (value) => console.log(typeof value === 'string' ? value : JSON.stringify(value, null, 2)),
} = {}) {
  const [command, ...input] = args
  if (!command || command === '--help' || command === '-h' || (Object.hasOwn(commandOptions, command) &&
      input.length === 1 && ['--help', '-h'].includes(input[0]))) {
    print(usage)
    return
  }
  const { values, target, forwarded } = parseCommand(command, input)
  const category = values.category === undefined ? undefined : slug(values.category, '--category')
  if (command === 'category:create') {
    const payload = {
      slug: slug(target, 'Category slug'),
      name: name(values.name),
      description: values.description,
      sortOrder: integer(values['sort-order'], 'sort-order'),
      isActive: activeOption(values),
    }
    print(await withRegistry(openRegistry, (registry) => registry.createCategory(payload)))
    return
  }
  if (command === 'category:list' || command === 'template:list') {
    print(await withRegistry(openRegistry, (registry) => command === 'category:list'
      ? registry.listCategories() : registry.listTemplates({ category })))
    return
  }
  const registration = command === 'template:register' ? {
    category,
    priceMinor: integer(values['price-minor'], 'price-minor', { min: 0 }),
    isActive: activeOption(values),
    requireChecksum: values.package !== undefined,
  } : undefined
  if (values.package !== undefined) {
    if (values.package.includes('\0') || /(?:^|[/\\])\.\.(?:[/\\]|$)/.test(values.package)) {
      throw new Error('Invalid template package directory')
    }
    const packageDir = resolve(cwd, values.package)
    if (registration) {
      print(await withRegistry(openRegistry, (registry) => registry.registerPackage(packageDir, registration)))
    } else {
      const { manifest, checksum } = await inspectPackage(packageDir, { requireChecksum: true })
      print({ id: manifest.id, version: manifest.version, checksum })
    }
    return
  }
  const source = parseSource(target)
  const rootDir = await realpath(root)
  if (command === 'template:create') {
    print(await createSource(rootDir, source, values, runNpm))
    return
  }
  const sourceDir = await sourceDirectory(rootDir, source)
  await directory(sourceDir)
  await scanTree(sourceDir, { sourceRoot: true })
  // Dev needs only the source and its Vite dependencies, not the server validator.
  const manifest = command === 'template:dev'
    ? await readJson(join(sourceDir, 'manifest.json'))
    : (await inspectPackage(sourceDir, inspectSourceOptions)).manifest
  const pkg = await readJson(join(sourceDir, 'package.json'))
  if (manifest.id !== source.id || manifest.category !== source.category || pkg.name !== source.id || pkg.version !== manifest.version) {
    throw new Error('Source path, manifest identity and npm package name/version must match')
  }
  if (command === 'template:dev') {
    await runNpm(['run', 'dev', ...(forwarded.length ? ['--', ...forwarded] : [])], sourceDir)
  } else if (command === 'template:validate') {
    await runNpm(['run', 'validate'], sourceDir)
    print({ id: manifest.id, version: manifest.version })
  } else {
    await runNpm(['run', 'build'], sourceDir)
    if (registration) {
      print(await withRegistry(openRegistry, (registry) => registry.registerPackage(sourceDir, registration)))
    } else {
      const { checksum } = await inspectPackage(sourceDir, builtOptions)
      print({ id: manifest.id, version: manifest.version, checksum })
    }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    await runTemplateCli(process.argv.slice(2))
  } catch (error) {
    console.error(`template-cli: ${error.message}`)
    process.exitCode = 1
  }
}
