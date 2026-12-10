import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { test } from 'node:test'

const readJson = async (file) => JSON.parse(await readFile(new URL(`../${file}`, import.meta.url), 'utf8'))
const [manifest, defaults] = await Promise.all(['manifest.json', 'defaults.json'].map(readJson))

async function listFiles(directory, prefix = '') {
  const files = []
  for (const entry of await readdir(new URL(prefix, directory), { withFileTypes: true })) {
    const path = `${prefix}${entry.name}`
    if (entry.isDirectory()) files.push(...await listFiles(directory, `${path}/`))
    else {
      assert.ok(entry.isFile(), `Not a regular build file: ${path}`)
      files.push(path)
    }
  }
  return files
}

for (const target of ['preview', 'published']) {
  test(`${target}: only compiled/explicit assets, relative entry links, no sourcemaps`, async () => {
    const directory = new URL(`../dist-${target}/`, import.meta.url)
    const files = await listFiles(directory)
    assert.ok(files.includes(manifest.entry))
    assert.ok(files.includes(manifest.cover))
    const scriptFiles = files.filter((file) => file.endsWith('.js'))
    assert.ok(scriptFiles.length > 0)

    for (const file of files) {
      const builtAsset = /^assets\/[\w.-]+\.(?:js|css|svg|png|jpe?g|webp|avif|woff2|mp3|webm)$/.test(file)
      assert.ok(file === manifest.entry || file === manifest.cover || builtAsset, `Unexpected build file: ${file}`)
      if (/\.(?:html|css|js|svg)$/.test(file)) {
        const source = await readFile(new URL(file, directory), 'utf8')
        assert.doesNotMatch(source, /sourceMappingURL\s*=/)
        if (process.env.VITE_TEMPLATE_CANARY) assert.ok(!source.includes(process.env.VITE_TEMPLATE_CANARY))
      }
    }

    const html = await readFile(new URL(manifest.entry, directory), 'utf8')
    const links = Array.from(html.matchAll(/\b(?:src|href)="([^"]+)"/g), (match) => match[1])
    assert.ok(links.some((path) => path.endsWith('.js')))
    for (const link of links) assert.ok(link.startsWith('./') && files.includes(link.slice(2)), `Invalid entry resource: ${link}`)

    const scripts = await Promise.all(scriptFiles.map((file) => readFile(new URL(file, directory), 'utf8')))
    assert.equal(scripts.some((script) => script.includes(defaults.title)), target === 'preview')
    assert.equal(scripts.some((script) => script.includes('./invitation.json')), target === 'published')
    const css = await Promise.all(files.filter((file) => file.endsWith('.css'))
      .map((file) => readFile(new URL(file, directory), 'utf8')))
    assert.equal(css.some((style) => style.includes('.template-sdk-watermark')), target === 'preview')
    for (const marker of ['TEMPLATE_READY', 'INIT_REQUIRED', 'template-sdk-watermark']) {
      assert.equal(scripts.some((script) => script.includes(marker)), target === 'preview')
    }
  })
}
