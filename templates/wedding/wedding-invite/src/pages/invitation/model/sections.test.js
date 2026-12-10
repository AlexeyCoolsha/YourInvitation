import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getPresentation, getThemeStyle } from './sections.js';

const sections = [
  { type: 'wishes', enabled: true },
  { type: 'cover', enabled: true },
  { type: 'calendar', enabled: false },
  { type: 'countdown', enabled: true },
];

test('closed invitation shows only its cover, even when reordered', () => {
  assert.deepEqual(getPresentation(sections, false), { hasCover: true, opening: true, visible: [sections[1]] });
});

test('open invitation preserves configured order and omits disabled sections', () => {
  assert.deepEqual(getPresentation(sections, true), { hasCover: true, opening: false, visible: [sections[0], sections[1], sections[3]] });
});

test('invitation with disabled cover opens directly', () => {
  const coverDisabled = sections.map((item) => item.type === 'cover' ? { ...item, enabled: false } : item);
  assert.deepEqual(getPresentation(coverDisabled, false), { hasCover: false, opening: false, visible: [sections[0], sections[3]] });
});

test('theme maps schema-validated settings to fixed component tokens', () => {
  assert.deepEqual(getThemeStyle({ font: 'system', accent: '#a88011' }), {
    '--invite-accent': '#a88011', '--invite-paper': undefined,
    '--invite-text': undefined, '--invite-font': 'Arial, sans-serif',
  });
});
