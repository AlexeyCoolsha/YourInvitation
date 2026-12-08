import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, access } from 'node:fs/promises';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const client = fileURLToPath(new URL('../', import.meta.url));
const project = resolve(client, 'src/templates/WeddingInvite');
async function sources(root, exclusions = []) {
  const result = [];
  for (const entry of await readdir(root, { withFileTypes: true })) {
    if (['node_modules', 'dist', ...exclusions].includes(entry.name)) continue;
    const file = resolve(root, entry.name);
    if (entry.isDirectory()) result.push(...await sources(file));
    else if (/\.(?:js|jsx|mjs)$/.test(entry.name)) result.push(file);
  }
  return result;
}
const imports = (text) => [...text.matchAll(/(?:from\s*|import\s*\()\s*['"]([^'"]+)['"]/g)].map((match) => match[1]);
const inside = (root, target) => !relative(root, target).startsWith('..');

test('WeddingInvite has its own document, lockfile, Vite build and declared dependencies', async () => {
  const pkg = JSON.parse(await readFile(resolve(project, 'package.json'), 'utf8'));
  assert.equal(pkg.name, 'wedding-invite');
  assert.equal(pkg.scripts.build, 'vite build');
  assert.ok(pkg.dependencies.react && pkg.dependencies['react-dom']);
  await access(resolve(project, 'package-lock.json'));
  assert.match(await readFile(resolve(project, 'index.html'), 'utf8'), /src="\.\/main\.jsx"/);
  assert.match(await readFile(resolve(project, 'vite.config.js'), 'utf8'), /base: '\.\/'/);
});

test('invitation source imports only its own files and own declared packages', async () => {
  const pkg = JSON.parse(await readFile(resolve(project, 'package.json'), 'utf8'));
  const packages = new Set([...Object.keys(pkg.dependencies), ...Object.keys(pkg.devDependencies)]);
  for (const file of await sources(project)) {
    for (const specifier of imports(await readFile(file, 'utf8'))) {
      if (specifier.startsWith('.')) assert.ok(inside(project, resolve(dirname(file), specifier)), `${file}: external source ${specifier}`);
      else if (specifier.startsWith('@invite/')) assert.ok(inside(project, resolve(project, specifier.slice(8))));
      else if (!specifier.startsWith('node:')) {
        const name = specifier.startsWith('@') ? specifier.split('/').slice(0, 2).join('/') : specifier.split('/')[0];
        assert.ok(packages.has(name), `${file}: undeclared dependency ${specifier}`);
      }
    }
  }
});

test('landing has no imports of invitation source or its local model', async () => {
  for (const file of await sources(resolve(client, 'src'), ['templates'])) {
    for (const specifier of imports(await readFile(file, 'utf8'))) {
      assert.ok(!specifier.startsWith('@/templates') && !specifier.startsWith('@invite'), `${file}: embedded invitation`);
      if (specifier.startsWith('.')) assert.ok(!inside(resolve(client, 'src/templates'), resolve(dirname(file), specifier)), `${file}: embedded invitation`);
    }
  }
  for (const old of ['src/entities/invitation', 'src/features/attendance', 'src/app/router/previewRegistry.js', 'src/templates/registry.js']) {
    await assert.rejects(access(resolve(client, old)), { code: 'ENOENT' });
  }
});

test('ready card is one ordinary full-card anchor, without nested router links', async () => {
  const card = await readFile(resolve(client, 'src/entities/template/ui/TemplateCard/TemplateCard.jsx'), 'utf8');
  assert.match(card, /as=\{demoUrl \? 'a' : 'article'\}/);
  assert.match(card, /href=\{demoUrl \|\| undefined\}/);
  assert.doesNotMatch(card, /from 'react-router'|<Link|<a[\s>]/);
});
