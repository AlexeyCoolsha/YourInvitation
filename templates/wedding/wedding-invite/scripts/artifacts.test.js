import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';

const readJson = async (file) => JSON.parse(await readFile(new URL(`../${file}`, import.meta.url), 'utf8'));
const [manifest, defaults] = await Promise.all(['manifest.json', 'defaults.json'].map(readJson));
const license = 'licenses/Forum-LICENSE.txt';

async function listFiles(directory, prefix = '') {
  const files = [];
  for (const entry of await readdir(new URL(prefix, directory), { withFileTypes: true })) {
    const path = `${prefix}${entry.name}`;
    if (entry.isDirectory()) files.push(...await listFiles(directory, `${path}/`));
    else {
      assert.ok(entry.isFile(), `Not a regular build file: ${path}`);
      files.push(path);
    }
  }
  return files;
}

for (const target of ['preview', 'published']) {
  test(`${target}: only compiled/explicit assets, relative entry links, and no sourcemaps`, async () => {
    const directory = new URL(`../dist-${target}/`, import.meta.url);
    const files = await listFiles(directory);
    const readAsset = (path, encoding) => readFile(new URL(path, directory), encoding);
    assert.deepEqual(await readAsset(manifest.cover), await readFile(new URL('../src/shared/assets/wedding-invite-preview.webp', import.meta.url)));
    assert.deepEqual(await readAsset(license), await readFile(new URL('../src/shared/assets/fonts/Forum-LICENSE.txt', import.meta.url)));
    for (const extension of ['js', 'css', 'woff2', 'ttf', 'mp3', 'webp']) {
      assert.ok(files.some((file) => file.startsWith('assets/') && file.endsWith(`.${extension}`)), `Missing ${extension} asset`);
    }

    const html = await readAsset(manifest.entry, 'utf8');
    const links = Array.from(html.matchAll(/\b(?:src|href)="([^"]+)"/g), (match) => match[1]);
    assert.ok(links.some((path) => path.endsWith('.js')));
    assert.ok(links.some((path) => path.endsWith('.css')));
    for (const link of links) assert.ok(link.startsWith('./') && files.includes(link.slice(2)), `Invalid entry resource: ${link}`);

    for (const file of files) {
      const builtAsset = /^assets\/[\w.-]+\.(?:js|css|svg|png|webp|woff2|ttf|mp3)$/.test(file);
      assert.ok(file === manifest.entry || file === manifest.cover || file === license || builtAsset, `Unexpected build file: ${file}`);
      if (/\.(?:html|css|js|svg)$/.test(file)) {
        const source = await readAsset(file, 'utf8');
        assert.doesNotMatch(source, /sourceMappingURL\s*=/);
        assert.doesNotMatch(source, /api\.telegram\.org|TELEGRAM_BOT_TOKEN|TELEGRAM_CHAT_ID/);
        if (process.env.VITE_TEMPLATE_CANARY) assert.ok(!source.includes(process.env.VITE_TEMPLATE_CANARY));
      }
    }
  });

  test(`${target}: bundles contain only their runtime graph`, async () => {
    const directory = new URL(`../dist-${target}/`, import.meta.url);
    const textFiles = (await listFiles(directory)).filter((file) => /\.(?:js|css|html)$/.test(file));
    const content = (await Promise.all(textFiles.map((file) => readFile(new URL(file, directory), 'utf8')))).join('\n');
    const isPreview = target === 'preview';
    const demoLocation = defaults.sections.find(({ type }) => type === 'location').data.name;
    assert.equal(content.includes(defaults.event.title), isPreview);
    assert.equal(content.includes(demoLocation), isPreview);
    assert.equal(content.includes('template-sdk-watermark'), isPreview);
    assert.equal(content.includes('./invitation.json'), !isPreview);
    if (!isPreview) assert.doesNotMatch(content, /#template-editor|TEMPLATE_READY|INIT_REQUIRED/);
    if (process.env.TEMPLATE_EDITOR_ORIGIN) assert.equal(content.includes(process.env.TEMPLATE_EDITOR_ORIGIN), isPreview);
  });
}
