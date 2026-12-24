import { createPreviewData } from '../src/app/previewData.js';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createInvitationValidator, loadPublishedInvitation, PROTOCOL_VERSION } from '@your-invitation/template-sdk';

const readJson = async (file) => JSON.parse(await readFile(new URL(`../${file}`, import.meta.url), 'utf8'));
const [manifest, manifestSchema, defaults, schema, pkg] = await Promise.all(
  ['manifest.json', 'manifest.schema.json', 'defaults.json', 'schema.json', 'package.json'].map(readJson),
);
const validateManifest = createInvitationValidator(manifestSchema);
const validateData = createInvitationValidator(schema);
const section = (data, type) => data.sections.find((item) => item.type === type).data;

function assertInvalid(change) {
  const data = structuredClone(defaults);
  change(data);
  assert.equal(validateData(data), false);
}

test('manifest matches package identity, version, directory, and protocol', () => {
  assert.ok(validateManifest(manifest));
  assert.equal(manifest.id, pkg.name);
  assert.equal(manifest.version, pkg.version);
  assert.equal(manifest.protocolVersion, PROTOCOL_VERSION);
  assert.ok(new URL('../', import.meta.url).pathname.endsWith(`/${manifest.category}/${manifest.id}/`));
  assert.equal(validateManifest({ ...manifest, cover: '../cover.webp' }), false);
  assert.equal(validateManifest({ ...manifest, version: '01.2.3' }), false);
});

test('defaults and reordered/hidden scenes are valid; each section type is unique and typed', () => {
  assert.ok(validateData(defaults));
  const data = structuredClone(defaults);
  data.sections[0].enabled = false;
  data.sections.reverse();
  assert.ok(validateData(data));
  assertInvalid((data) => { data.sections[1] = { ...data.sections[0], enabled: false }; });
  assertInvalid((data) => { data.sections[0].type = 'unknown'; });
  assertInvalid((data) => { data.sections[0].type = 'introduction'; });
  assertInvalid((data) => { data.unexpected = true; });
  assertInvalid((data) => { data.event.participants.pop(); });
  assertInvalid((data) => { data.event.title = '  '; });
});

test('event date requires a real calendar day and explicit UTC offset', () => {
  const data = structuredClone(defaults);
  for (const startsAt of ['2028-02-29T04:05:06Z', '2000-02-29T04:05:06-03:30', '2300-04-30T00:00:00+14:00']) {
    data.event.startsAt = startsAt;
    assert.ok(validateData(data), startsAt);
  }
  for (const startsAt of ['2027-06-13T04:05:06', '2027-02-29T04:05:06Z', '1900-02-29T04:05:06Z', '2027-04-31T04:05:06Z', '2027-06-13T24:00:00Z', '2027-06-13T15:00:00+14:01']) {
    assertInvalid((data) => { data.event.startsAt = startsAt; });
  }
});

test('only bundled media keys, HTTPS map links, and safe theme tokens are accepted', () => {
  assertInvalid((data) => { section(data, 'cover').image = '../private.png'; });
  assertInvalid((data) => { data.music.track = 'https://other.invalid/private.mp3'; });
  for (const mapUrl of ['javascript:alert(1)', '//other.invalid/', 'http://other.invalid/', 'https://other.invalid@evil.invalid/']) {
    assertInvalid((data) => { section(data, 'location').mapUrl = mapUrl; });
  }
  assertInvalid((data) => { data.theme = { accent: 'url(https://other.invalid/)' }; });
  assertInvalid((data) => { section(data, 'dress-code').colors[0].value = 'bad'; });
});

test('attendance configuration describes controls only, with no endpoint or recipient', () => {
  assertInvalid((data) => { section(data, 'attendance').action = '/submit'; });
  assertInvalid((data) => { delete section(data, 'attendance').fields[0].options; });
  assertInvalid((data) => { section(data, 'attendance').fields[1].options = ['Unexpected option']; });
  assertInvalid((data) => { section(data, 'attendance').fields[2].placeholder = 'Unexpected placeholder'; });
});

test('published loader uses only the matching snapshot and never falls back to defaults', async () => {
  const data = structuredClone(defaults);
  data.event.title = 'Опубликованное приглашение';
  const snapshot = { protocolVersion: 1, templateId: manifest.id, templateVersion: manifest.version, data };
  let response = Response.json(snapshot);
  const options = {
    manifest, validate: validateData, documentUrl: 'https://example.invalid/invite/nested/',
    async fetcher(url, options) {
      assert.equal(url.href, 'https://example.invalid/invite/nested/invitation.json');
      assert.deepEqual(options, { credentials: 'omit', redirect: 'error' });
      return response;
    },
  };
  assert.deepEqual(await loadPublishedInvitation(options), data);
  response = Response.json({ ...snapshot, templateVersion: '0.0.0' });
  await assert.rejects(loadPublishedInvitation(options), /Incompatible/);
  response = Response.json({ ...snapshot, data: {} });
  await assert.rejects(loadPublishedInvitation(options), /Incompatible/);
  response = new Response(null, { status: 404 });
  await assert.rejects(loadPublishedInvitation(options), /not found/);
});

test('rolling public preview stays in the future across midnight, leap day and year changes', () => {
  const original = structuredClone(defaults);
  for (const [now, day] of [
    ['2026-12-31T20:59:59Z', '2027-02-14'],
    ['2026-12-31T21:00:00Z', '2027-02-15'],
    ['2028-01-15T12:00:00Z', '2028-02-29'],
    ['2050-06-13T00:00:00Z', '2050-07-28'],
  ]) {
    const sample = createPreviewData(defaults, Date.parse(now));
    assert.ok(validateData(sample));
    assert.equal(sample.event.startsAt, day + 'T15:00:00+03:00');
    assert.equal(section(sample, 'calendar').markedDay, undefined);
    assert.ok(!section(sample, 'attendance').text.includes('15 апреля 2026'));
  }
  assert.deepEqual(defaults, original);
});
