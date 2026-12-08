import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveTemplateDestination } from './destination.js';

test('legacy invitation URL resolves to a standalone static directory or external host', () => {
  assert.equal(resolveTemplateDestination('/templates/wedding-invite/', 'https://site.test/templates/wedding-invite'), 'https://site.test/templates/wedding-invite/');
  assert.equal(resolveTemplateDestination('https://invite.test/', 'https://site.test/templates/wedding-invite'), 'https://invite.test/');
});

test('missing publications and invalid schemes cannot cause redirect loops or script execution', () => {
  assert.equal(resolveTemplateDestination('/templates/wedding-invite/', 'https://site.test/templates/wedding-invite/'), null);
  assert.equal(resolveTemplateDestination(undefined, 'https://site.test/'), null);
  assert.equal(resolveTemplateDestination('javascript:alert(1)', 'https://site.test/'), null);
});
