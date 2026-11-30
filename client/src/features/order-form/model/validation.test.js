import test from 'node:test';
import assert from 'node:assert/strict';
import { initialValues, validateField, validateForm, formatDate, formatPhone, toPayload } from './validation.js';

const now = new Date(2026, 10, 30, 12);
const valid = { ...initialValues, name: 'Анна-Мария O’Neil', phone: '+7 (999) 123-45-67', contact: '@anna_neil', eventType: 'Свадьба', consent: true };

test('required fields and allowed types', () => {
  assert.deepEqual(validateForm(valid, now), {});
  for (const field of ['name', 'phone', 'contact', 'eventType']) {
    assert(validateField(field, { ...valid, [field]: '   ' }, now));
    assert(validateField(field, { ...valid, [field]: null }, now));
  }
  assert(validateField('consent', initialValues, now));
  assert(validateField('consent', { ...valid, consent: 'true' }, now));
  assert(validateField('method', { ...valid, method: 'javascript:alert(1)' }, now));
  for (const name of ['Жан-Люк', 'Мария', '李 明', "D’Arcy", 'José']) assert.equal(validateField('name', { ...valid, name }), '');
  for (const name of ['<script>', 'Анна123', 'Анна\nМария']) assert(validateField('name', { ...valid, name }));
});

test('phone formatting and paste normalization', () => {
  for (const value of ['89991234567', '+7 (999) 123-45-67', '9991234567']) assert.equal(formatPhone(value), '+7 (999) 123-45-67');
  assert.equal(formatPhone(''), '');
  for (const value of ['+7 (999) 12', '+1 212 555 1234', '799912345678', 'abc']) assert(validateField('phone', { ...valid, phone: formatPhone(value) }));
  assert.equal(toPayload(valid).phone, '+79991234567');
});

test('optional values, length and control characters', () => {
  for (const field of ['template', 'date', 'details']) assert.equal(validateField(field, valid, now), '');
  for (const [field, count] of [['name',101],['contact',201],['eventType',121],['template',121],['details',3001]]) assert(validateField(field, { ...valid, [field]: 'a'.repeat(count) }, now));
  assert.equal(validateField('details', { ...valid, details: 'Первая строка\nВторая строка' }), '');
  assert(validateField('details', { ...valid, details: '\u0000' }));
});

test('calendar validity, leap years and past dates', () => {
  assert.equal(formatDate('30112026'), '30.11.2026');
  for (const date of ['30.11.2026', '01.12.2026', '29.02.2028']) assert.equal(validateField('date', { ...valid, date }, now), '');
  for (const date of ['29.11.2026', '29.02.2027', '31.04.2027', '00.12.2027', '01.13.2027', '1.1.2027', '01.01.0000']) assert(validateField('date', { ...valid, date }, now), date);
  assert.equal(toPayload({ ...valid, date: '01.12.2026' }).date, '2026-12-01');
  assert.equal(toPayload(valid).date, null);
});

test('Telegram and VK profile allowlists', () => {
  for (const contact of ['@anna_neil', 'anna_neil', 'https://t.me/anna_neil', 'https://telegram.me/anna_neil/']) assert.equal(validateField('contact', { ...valid, contact }), '');
  for (const contact of ['@a', 'https://t.me.evil.com/anna_neil', 'javascript:alert(1)', 'https://t.me/anna_neil?x=y', 'https://t.me/+invite', 'https://evil.com/a']) assert(validateField('contact', { ...valid, contact }));
  for (const contact of ['@anna_neil', 'https://vk.com/id123', 'https://vk.ru/anna.neil']) assert.equal(validateField('contact', { ...valid, method: 'vk', contact }), '');
  for (const contact of ['', 'https://vk.com.evil.test/anna_neil', 'https://vk.com/id123?x=y', 'javascript:alert(1)']) assert(validateField('contact', { ...valid, method: 'vk', contact }));
});
