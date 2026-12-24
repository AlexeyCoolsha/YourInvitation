import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { stripeOffset } from '../../timeline/ui/progress.js';

test('timeline follows scroll at 1.2x and stays within the path', () => {
  assert.equal(stripeOffset(1200, 1200, 800), '1.000');
  assert.equal(stripeOffset(800, 1200, 800), '1.000');
  assert.equal(stripeOffset(0, 1200, 800), '0.520');
  assert.equal(stripeOffset(-1200, 1200, 800), '0.000');
});
test('collage retains both curls and draws for 9.5 seconds inside the oversized wrapper', async () => {
  const source = await readFile(new URL('./Cover.jsx', import.meta.url), 'utf8');
  const style = await readFile(
    new URL('../../../shared/styles/components/_collage.scss', import.meta.url),
    'utf8',
  );
  assert.match(source, /M481\.423 519\.79/);
  assert.match(source, /9500ms/);
  assert.match(style, /\.collage-stripe\s*\{[^}]*width: 125%[^}]*left: 50%[^}]*translateX\(-50%\)/);
  assert.match(style, /transition: stroke-dashoffset var\(--collage-stripe-duration/);
});
test('reduced motion shows complete paths', async () => {
  const style = await readFile(
    new URL('../../../shared/styles/invitation.module.scss', import.meta.url),
    'utf8',
  );
  assert.match(style, /prefers-reduced-motion: reduce[^]*stroke-dashoffset: 0/);
});
