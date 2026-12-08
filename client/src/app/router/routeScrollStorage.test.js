import test from 'node:test';
import assert from 'node:assert/strict';
import { readRoutePosition, saveRoutePosition } from './routeScrollStorage.js';

test('cross-document snapshot contains only valid numeric viewport coordinates', () => {
  const values = new Map();
  const storage = { getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value) };
  saveRoutePosition('catalog', { left: 0, top: 420, name: 'must not be persisted' }, storage);
  assert.deepEqual(readRoutePosition('catalog', storage), { left: 0, top: 420 });
  assert.deepEqual(JSON.parse([...values.values()][0]), { left: 0, top: 420 });
  saveRoutePosition('invalid', { left: 0, top: -1 }, storage);
  assert.equal(readRoutePosition('invalid', storage), null);
});

test('unavailable or corrupted storage cannot break navigation', () => {
  const unavailable = { getItem: () => { throw Error('disabled'); }, setItem: () => { throw Error('disabled'); } };
  assert.doesNotThrow(() => saveRoutePosition('catalog', { left: 0, top: 100 }, unavailable));
  assert.equal(readRoutePosition('catalog', unavailable), null);
  assert.equal(readRoutePosition('catalog', { getItem: () => 'not JSON' }), null);
  assert.equal(readRoutePosition('catalog', { getItem: () => '{"left":0,"top":"guest"}' }), null);
});
