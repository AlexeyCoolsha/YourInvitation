import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { inspectTemplatePackage } from './template-package.mjs'

// A complete trusted package for isolated HTTP and browser tests.
export function makeRelease(directory, version = '1.0.0', name = 'Example') {
  const manifest = { id: 'example', category: 'wedding', version, name,
    protocolVersion: 1, entry: 'index.html', cover: 'cover.svg' }
  const schema = { $schema: 'https://json-schema.org/draft/2020-12/schema', type: 'object' }
  mkdirSync(directory, { recursive: true })
  for (const [file, value] of Object.entries({ manifest, schema, defaults: { note: 'example' } })) {
    writeFileSync(join(directory, file + '.json'), JSON.stringify(value))
  }
  for (const target of ['preview', 'published']) {
    const output = join(directory, 'dist-' + target)
    mkdirSync(join(output, 'assets'), { recursive: true })
    writeFileSync(join(output, 'index.html'), '<script type="module" src="./assets/main.js"></script>')
    writeFileSync(join(output, 'assets', 'main.js'), '// ' + target)
    writeFileSync(join(output, 'cover.svg'), '<svg/>')
  }
  const { checksum } = inspectTemplatePackage(directory, { requireChecksum: false })
  writeFileSync(join(directory, 'checksum.txt'), checksum)
  return checksum
}
