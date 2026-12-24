import test from 'node:test';
import assert from 'node:assert/strict';
import { displacement, updatePull } from './pull.js';

test('pull follows the finger through 56px and resists further travel without freezing', () => {
  assert.equal(displacement(56, 700), 56);
  assert.ok(displacement(100, 700) > 56);
  assert.ok(displacement(100, 700) < 100);
  assert.ok(displacement(200, 700) > displacement(100, 700));
});

test('small reversals keep readiness, deliberate reversals allow a new pull', () => {
  const held = updatePull({ ready: true, peak: 200 }, 129);
  assert.equal(held.ready, true);
  const cancelled = updatePull(held, 128);
  assert.equal(cancelled.ready, false);
  assert.equal(updatePull(cancelled, 151).trough, 128);
  assert.equal(updatePull(cancelled, 152).trough, null);
  assert.equal(updatePull({ ready: true, peak: 56 }, 36).ready, false);
});
