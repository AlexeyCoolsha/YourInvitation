import { createHash } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, openSync, readFileSync, readdirSync, readSync, realpathSync } from 'node:fs'
import path from 'node:path'
import Ajv2020 from 'ajv/dist/2020.js'

const draft = 'https://json-schema.org/draft/2020-12/schema'
const metadataNames = ['manifest.json', 'schema.json', 'defaults.json']
const targets = ['preview', 'published']
const checksumName = 'checksum.txt'
const manifestSchema = JSON.parse(readFileSync(new URL('../../scaffolds/template/manifest.schema.json', import.meta.url), 'utf8'))
const makeAjv = () => new Ajv2020({ ownProperties: true })
const manifestAjv = makeAjv()
const validateManifest = manifestAjv.compile(manifestSchema)
const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')
const byPath = ([first], [second]) => first < second ? -1 : first > second ? 1 : 0
const MAX_METADATA = 1024 * 1024
const MAX_FILE = 32 * 1024 * 1024
const MAX_ARTIFACT_BYTES = 128 * 1024 * 1024
const MAX_ARTIFACT_ENTRIES = 4096
const staticExtension = /\.(?:js|css|svg|png|jpe?g|gif|webp|avif|ico|woff2?|ttf|otf|mp3|ogg|wav|m4a|mp4|webm)$/
const licenseName = /^(?:[A-Za-z0-9][A-Za-z0-9._-]*[-_])?LICENSE\.txt$/
const forbiddenName = /^(?:con|prn|aux|nul|com[0-9]|lpt[0-9]|src|node_modules)(?:\.|$)/i

function isLinked(filename, stat) {
  if (stat.isSymbolicLink()) return true
  if (process.platform !== 'win32') return false
  // Windows junctions may be reported as regular directories by lstat in some
  // environments. Also reject alternate path spellings that resolve elsewhere.
  const actual = realpathSync.native(filename).toLowerCase()
  const expected = path.join(realpathSync.native(path.dirname(filename)), path.basename(filename)).toLowerCase()
  return actual !== expected
}

function assertDirectory(filename) {
  const stat = lstatSync(filename)
  if (!stat.isDirectory() || isLinked(filename, stat)) throw new Error(`Not a regular directory (symlinks are forbidden): ${filename}`)
}

function getPackageRoot(packageDir) {
  if (typeof packageDir !== 'string' || !packageDir || packageDir.includes('\0') || /(?:^|[/\\])\.\.(?:[/\\]|$)/.test(packageDir)) {
    throw new Error('Invalid template package directory')
  }
  const absolute = path.resolve(packageDir)
  const { root } = path.parse(absolute)
  let current = root
  assertDirectory(current)
  for (const component of absolute.slice(root.length).split(path.sep).filter(Boolean)) {
    current = path.join(current, component)
    assertDirectory(current)
  }
  return absolute
}

function readRegularFile(filename, limit, optional = false) {
  const stat = lstatSync(filename, { throwIfNoEntry: !optional })
  if (!stat) return null
  if (!stat.isFile() || stat.nlink !== 1 || isLinked(filename, stat)) {
    throw new Error(`Not a regular file (links are forbidden): ${filename}`)
  }
  if (stat.size > limit) throw new Error(`Template package size limit exceeded: ${filename}`)
  const descriptor = openSync(filename, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0))
  try {
    const opened = fstatSync(descriptor)
    const sameFile = (current) => current.isFile() && current.nlink === 1 && current.dev === stat.dev &&
      current.ino === stat.ino && current.size === stat.size && current.ctimeMs === stat.ctimeMs && current.mtimeMs === stat.mtimeMs
    if (!sameFile(opened)) throw new Error(`File changed during inspection: ${filename}`)
    const bytes = Buffer.allocUnsafe(opened.size)
    for (let offset = 0; offset < bytes.length;) {
      const count = readSync(descriptor, bytes, offset, bytes.length - offset, offset)
      if (!count) throw new Error(`File changed during inspection: ${filename}`)
      offset += count
    }
    if (!sameFile(fstatSync(descriptor))) throw new Error(`File changed during inspection: ${filename}`)
    return bytes
  } finally {
    closeSync(descriptor)
  }
}

function parseJson(bytes, filename) {
  let value
  try {
    value = JSON.parse(utf8.decode(bytes))
  } catch (error) {
    throw new Error(`Invalid UTF-8 JSON in ${filename}`, { cause: error })
  }
  // Match the SDK's limits and reject numbers JSON.parse can turn into infinity.
  const stack = [[value, 0]]
  let visited = 0
  while (stack.length) {
    const [item, depth] = stack.pop()
    if (++visited > 20_000 || depth > 64 || (typeof item === 'number' && !Number.isFinite(item))) {
      throw new Error(`JSON limits exceeded in ${filename}`)
    }
    if (item && typeof item === 'object') {
      const children = Object.values(item)
      if (visited + stack.length + children.length > 20_000) throw new Error(`JSON limits exceeded in ${filename}`)
      for (const child of children) stack.push([child, depth + 1])
    }
  }
  return value
}

export function compileTemplateSchema(schema) {
  if (!schema || schema.$schema !== draft) throw new Error('schema.json must declare JSON Schema Draft 2020-12')
  const schemas = [schema]
  while (schemas.length) {
    const node = schemas.pop()
    if (!node || typeof node !== 'object' || Array.isArray(node)) continue
    if (Object.hasOwn(node, '$schema') && node.$schema !== draft) throw new Error('schema.json contains an unsupported draft')
    for (const key of ['$ref', '$dynamicRef', '$recursiveRef']) {
      if (Object.hasOwn(node, key) && (typeof node[key] !== 'string' || !node[key].startsWith('#'))) {
        throw new Error(`schema.json: ${key} must be a local fragment`)
      }
    }
    for (const key of ['$defs', 'definitions', 'properties', 'patternProperties', 'dependentSchemas', 'dependencies']) {
      if (node[key] && typeof node[key] === 'object') schemas.push(...Object.values(node[key]))
    }
    for (const key of ['allOf', 'anyOf', 'oneOf', 'prefixItems']) {
      if (Array.isArray(node[key])) schemas.push(...node[key])
    }
    for (const key of ['additionalProperties', 'contains', 'contentSchema', 'else', 'if', 'items', 'not',
      'propertyNames', 'then', 'unevaluatedItems', 'unevaluatedProperties']) {
      if (Object.hasOwn(node, key)) schemas.push(node[key])
    }
  }
  const ajv = makeAjv()
  ajv.addKeyword({ keyword: 'x-ui-widget', metaSchema: { enum: ['text', 'textarea', 'checkbox', 'select', 'media'] } })
  let validate
  try {
    validate = ajv.compile(schema)
  } catch (error) {
    throw new Error(`Invalid schema.json: ${error.message}`, { cause: error })
  }
  if (validate.$async) throw new Error('schema.json must be synchronous')
  return validate
}

function validateSchemaAndDefaults(schema, defaults) {
  const validate = compileTemplateSchema(schema)
  if (!validate(defaults)) throw new Error(`Invalid defaults.json: ${manifestAjv.errorsText(validate.errors)}`)
}

function safeComponent(component) {
  return component.length <= 160 && /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(component) &&
    !component.endsWith('.') && !forbiddenName.test(component)
}

function allowedFile(relativePath, manifest) {
  if (relativePath === manifest.entry || relativePath === manifest.cover) return true
  if (relativePath.startsWith('assets/')) return staticExtension.test(relativePath)
  const parts = relativePath.split('/')
  return parts.length === 2 && parts[0] === 'licenses' && licenseName.test(parts[1])
}

function collectBuild(directory, manifest, budget) {
  assertDirectory(directory)
  const files = new Map()
  function walk(current, prefix = '') {
    const names = new Set()
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const relativePath = `${prefix}${entry.name}`
      const canonical = entry.name.toLowerCase()
      if (++budget.entries > MAX_ARTIFACT_ENTRIES || relativePath.length > 240) throw new Error('Too many or too deeply nested artifact entries')
      if (!safeComponent(entry.name) || names.has(canonical)) throw new Error(`Unsafe or ambiguous artifact path: ${relativePath}`)
      names.add(canonical)
      const filename = path.join(current, entry.name)
      if (entry.isSymbolicLink()) throw new Error(`Artifact symlinks are forbidden: ${relativePath}`)
      if (entry.isDirectory()) {
        assertDirectory(filename)
        walk(filename, `${relativePath}/`)
        continue
      }
      if (!entry.isFile() || !allowedFile(relativePath, manifest)) throw new Error(`Unexpected artifact file: ${relativePath}`)
      const bytes = readRegularFile(filename, Math.min(MAX_FILE, budget.bytes))
      budget.bytes -= bytes.length
      if (/\.(?:html|css|js|svg)$/.test(relativePath) && /(?:\/\/|\/\*)[#@]\s*sourceMappingURL\s*=/.test(bytes.toString('utf8'))) {
        throw new Error(`Sourcemap directive is forbidden: ${relativePath}`)
      }
      files.set(relativePath, bytes)
    }
  }
  walk(directory)
  for (const resource of [manifest.entry, manifest.cover]) {
    if (!files.get(resource)?.length) throw new Error(`Missing or empty artifact resource ${resource} in ${path.basename(directory)}`)
  }
  validateEntryResources(utf8.decode(files.get(manifest.entry)), files)
  return files
}

// Check the static resource attributes in the compiled entry, not JS/CSS runtime
// dependencies or HTML safety. Only already-collected files can be referenced.
function validateEntryResources(html, files) {
  const tags = /<!--[\s\S]*?-->|<([A-Za-z][\w:-]*)\b((?:[^<>"']|"[^"]*"|'[^']*')*)>/g
  let hasScript = false
  for (let match; (match = tags.exec(html));) {
    if (!match[1]) continue
    const tag = match[1].toLowerCase()
    if (tag === 'base') throw new Error('Artifact entry must not contain a base element')
    const attributes = /([^\s=<>"'/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s<>"']+)))?/g
    for (const [, attribute, doubleQuoted, singleQuoted, unquoted] of match[2].matchAll(attributes)) {
      const name = attribute.toLowerCase()
      const value = doubleQuoted ?? singleQuoted ?? unquoted ?? ''
      const references = name === 'srcset' || name === 'imagesrcset'
        ? value.split(',').map((item) => item.trim().split(/\s+/)[0])
        : ['src', 'href', 'poster', 'xlink:href'].includes(name) || (tag === 'object' && name === 'data') ? [value] : []
      for (const reference of references) {
        if (!reference.startsWith('./') || !files.has(reference.slice(2))) throw new Error(`Invalid entry resource: ${reference}`)
        if (tag === 'script' && name === 'src' && reference.endsWith('.js')) hasScript = true
      }
    }
    if (['script', 'style', 'title', 'textarea'].includes(tag)) {
      const end = new RegExp(`</${tag}\\s*>`, 'gi')
      end.lastIndex = tags.lastIndex
      if (end.test(html)) tags.lastIndex = end.lastIndex
    }
  }
  if (!hasScript) throw new Error('Artifact entry must reference a local JavaScript file')
}

/**
 * Inspect a trusted release directory; never execute its artifacts. Keep the
 * input tree private and quiescent during inspection. Stage only `files`, not a
 * subsequent reread: the returned buffers are the exact bytes that were hashed.
 * `checksum.txt` is an integrity check, not a signature or a trust decision.
 */
export function inspectTemplatePackage(packageDir, { requireChecksum = true, requireArtifacts = true } = {}) {
  if (requireChecksum && !requireArtifacts) throw new Error('Checksum verification requires both build artifacts')
  const directory = getPackageRoot(packageDir)
  const metadata = metadataNames.map((name) => readRegularFile(path.join(directory, name), MAX_METADATA))
  const [manifest, schema, defaults] = metadata.map((bytes, index) => parseJson(bytes, metadataNames[index]))
  if (!validateManifest(manifest)) throw new Error(`Invalid manifest.json: ${manifestAjv.errorsText(validateManifest.errors)}`)
  if (['id', 'category', 'version', 'cover'].some((key) => manifest[key] !== manifest[key].trim()) || !manifest.name.trim()) {
    throw new Error('Invalid whitespace in manifest.json')
  }
  if (!manifest.cover.split('/').every(safeComponent)) throw new Error('Unsafe cover path in manifest.json')
  validateSchemaAndDefaults(schema, defaults)
  const files = []
  if (!requireArtifacts) return { manifest, schema, defaults, checksum: null, files }

  const budget = { bytes: MAX_ARTIFACT_BYTES, entries: 0 }
  const hashes = metadata.map((bytes, index) => [metadataNames[index], sha256(bytes)])
  for (const target of targets) {
    const folder = `dist-${target}`
    const build = collectBuild(path.join(directory, folder), manifest, budget)
    for (const [relativePath, content] of [...build].sort(byPath)) {
      files.push({ target, relativePath, content })
      hashes.push([`${folder}/${relativePath}`, sha256(content)])
    }
  }
  // Hex SHA-256 of UTF-8 JSON: sorted [package-relative POSIX path, hex SHA-256
  // of exact file bytes] pairs, with no trailing newline. The sidecar is excluded.
  const checksum = sha256(JSON.stringify(hashes.sort(byPath)))
  const expected = readRegularFile(path.join(directory, checksumName), 66, true)
  if (!expected && requireChecksum) throw new Error(`Missing ${checksumName}`)
  if (expected) {
    const value = expected.toString('latin1')
    if (!/^[a-f0-9]{64}(?:\r?\n)?$/.test(value)) throw new Error(`Invalid ${checksumName}`)
    if (value.trim() !== checksum) throw new Error('Template package checksum mismatch')
  }
  return { manifest, schema, defaults, checksum, files }
}
