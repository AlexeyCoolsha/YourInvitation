import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('oversized collage stripe belongs to a div wrapper, not a max-width-clamped SVG', async () => {
  const jsx = await readFile(new URL('./Cover.jsx', import.meta.url), 'utf8');
  const css = await readFile(new URL('./Cover.module.css', import.meta.url), 'utf8');
  assert.match(jsx, /<div className=\{styles\.stripe\} aria-hidden="true"><svg className=\{styles\.stripeSvg\}/);
  assert.match(css, /\.stripe\s*\{[^}]*width: 125%[^}]*left: 50%[^}]*translateX\(-50%\)/);
  assert.match(css, /\.stripeSvg\s*\{ width: 100%; height: auto; \}/);
  assert.match(jsx, /M481\.423 519\.79/); // Original lower subpath, not only the top curl.
});

test('both curls draw gradually over the original duration and remain visible with reduced motion', async () => {
  const css = await readFile(new URL('./Cover.module.css', import.meta.url), 'utf8');
  assert.match(css, /animation: draw 9500ms ease both/);
  assert.match(css, /@keyframes draw \{ from \{ stroke-dashoffset: 1; \} to \{ stroke-dashoffset: 0; \} \}/);
  assert.match(css, /prefers-reduced-motion: reduce[^\n]*animation: none; stroke-dashoffset: 0/);
});
