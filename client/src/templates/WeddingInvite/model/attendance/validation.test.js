import test from 'node:test';
import assert from 'node:assert/strict';
import { validateAttendance, previewAttendanceAdapter } from './validation.js';

const fields = [
  { id: 'attendance', type: 'radio', required: true, options: [{ value: 'yes' }, { value: 'no' }] },
  { id: 'name', type: 'text', required: true, minLength: 2, maxLength: 100 },
  { id: 'drinks', type: 'checkbox', options: [{ value: 'water' }, { value: 'wine' }] },
];

test('attendance requires configured answers and rejects whitespace-only names', () => {
  const result = validateAttendance(fields, { attendance: 'other', name: '  ' });
  assert.equal(result.isValid, false);
  assert.deepEqual(Object.keys(result.errors), ['attendance', 'name']);
});

test('only configured values cross adapter boundary, normalized without mutating input', () => {
  const values = { attendance: 'no', name: '  Иван Петров  ', drinks: ['water', 'unknown', 'water'], secret: 'ignored' };
  const result = validateAttendance(fields, values);
  assert.equal(result.isValid, true);
  assert.deepEqual(result.data, { attendance: 'no', name: 'Иван Петров', drinks: ['water'] });
  assert.equal(values.name, '  Иван Петров  ');
});

test('optional sections and variable fields are supported', () => {
  assert.equal(validateAttendance([], {}).isValid, true);
  assert.equal(validateAttendance([{ id: 'food', type: 'checkbox', required: true, options: [] }], {}).isValid, false);
  assert.equal(validateAttendance(fields, { attendance: 'yes', name: 'a'.repeat(101) }).isValid, false);
});

test('preview adapter explicitly returns demo, not successful delivery', async () => {
  assert.equal(previewAttendanceAdapter.mode, 'preview');
  assert.deepEqual(await previewAttendanceAdapter.submit(), { status: 'demo' });
});
