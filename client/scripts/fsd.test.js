import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { posix as path } from 'node:path';
import { Linter } from 'eslint';

const root = new URL('../src/', import.meta.url);
const layers = ['shared', 'entities', 'features', 'widgets', 'pages', 'app'];
const aliases = { '@': '', '@s': 'shared', '@su': 'shared/ui', '@sa': 'shared/api', '@sas': 'shared/assets' };
const files = new Set(readdirSync(root, { recursive: true })
  .map(file => file.replaceAll('\\', '/'))
  .filter(file => layers.includes(file.split('/')[0]) && /\.jsx?$/.test(file)));

function resolveModule(file, specifier) {
  const [alias, ...parts] = specifier.split('/');
  if (!specifier.startsWith('.') && !Object.hasOwn(aliases, alias)) return;
  const target = specifier.startsWith('.')
    ? path.join(path.dirname(file), specifier)
    : path.join(aliases[alias], ...parts);
  if (path.extname(target) && !/\.jsx?$/.test(target)) return;
  const resolved = ['', '.js', '.jsx', '/index.js'].map(ext => target + ext).find(name => files.has(name));
  assert.ok(resolved, file + ' cannot resolve ' + specifier);
  return resolved;
}

function dependencies(file) {
  const linter = new Linter();
  const messages = linter.verify(readFileSync(new URL(file, root), 'utf8'), {
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
  });
  assert.deepEqual(messages.filter(message => message.fatal), [], file);
  return linter.getSourceCode().ast.body.flatMap(node => {
    const target = node.source && resolveModule(file, node.source.value);
    return target ? [target] : [];
  });
}

const graph = new Map([...files].map(file => [file, dependencies(file)]));

test('site modules import lower layers via public slice APIs', () => {
  for (const [file, targets] of graph) {
    const [layer, slice] = file.split('/');
    for (const target of targets) {
      const [to, name, ...rest] = target.split('/');
      const edge = file + ' -> ' + target;
      if (layer === to) {
        if (layer !== 'shared' && layer !== 'app') assert.equal(name, slice, edge);
        continue;
      }
      assert.ok(layers.indexOf(to) < layers.indexOf(layer), edge);
      if (to !== 'shared') assert.equal(rest.join('/'), 'index.js', edge);
      else if (name === 'ui') assert.equal(rest.slice(1).join('/'), 'index.js', edge);
    }
  }
});

test('static site imports and re-exports are acyclic', () => {
  const visited = new Set();
  function visit(file, stack) {
    if (visited.has(file)) return;
    assert.ok(!stack.includes(file), [...stack, file].join(' -> '));
    for (const target of graph.get(file)) visit(target, [...stack, file]);
    visited.add(file);
  }
  for (const file of graph.keys()) visit(file, []);
});
