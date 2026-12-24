import assert from 'node:assert/strict';
import test from 'node:test';
import { adaptCatalog } from './catalog.js';

const origin = 'https://preview.example.org';
const previewUrl = origin + '/preview/summer/1.0.0+build/';
const row = {
  id: 'summer', version: '1.0.0+build', name: 'Лето', category: 'party',
  priceMinor: 12345, previewUrl, coverUrl: previewUrl + 'images/cover.svg',
};

test('registry categories and prices require no hardcoded template entries', () => {
  const { categories, templates } = adaptCatalog([{ slug: 'party', name: 'Вечеринка' }], [row]);
  assert.equal(categories[0].id, templates[0].categoryId);
  assert.equal(categories[0].label, 'Вечеринка');
  assert.equal(templates[0].price, 123.45);
  assert.equal(templates[0].preview.src, row.coverUrl);
  assert.equal(templates[0].demoUrl, previewUrl);
  assert.deepEqual(adaptCatalog([], []), { categories: [], templates: [] });
});

test('LAN clients use the site host and separate preview port', () => {
  const local = 'http://127.0.0.1:3002';
  const site = 'http://192.168.1.5:5173';
  const lan = 'http://192.168.1.5:3002';
  const entry = {
    ...row, previewUrl: previewUrl.replace(origin, local), coverUrl: row.coverUrl.replace(origin, local),
  };
  const [template] = adaptCatalog([], [entry], site).templates;
  assert.equal(template.demoUrl, previewUrl.replace(origin, lan));
  assert.equal(template.preview.src, row.coverUrl.replace(origin, lan));
  assert.throws(() => adaptCatalog([], [entry], lan));
  assert.equal(adaptCatalog([], [row], site).templates[0].demoUrl, previewUrl);
});

test('rejects same-origin, executable and mismatched preview links', () => {
  assert.throws(() => adaptCatalog([], [row], origin));
  for (const change of [{ previewUrl: 'javascript:void(0)' }, { version: '2.0.0' }, { coverUrl: origin + '/other' }]) {
    assert.throws(() => adaptCatalog([], [{ ...row, ...change }]));
  }
});
