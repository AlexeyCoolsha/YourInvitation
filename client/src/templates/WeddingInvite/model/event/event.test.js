import test from 'node:test';
import assert from 'node:assert/strict';
import { getCountdown, getEventCalendar, getVisibleSections, formatEventDate } from './event.js';

test('countdown uses an absolute instant and clamps elapsed/invalid dates', () => {
  const now = Date.parse('2027-06-11T12:00:00Z');
  assert.deepEqual(getCountdown('2027-06-13T15:00:00+03:00', now), { days: 2, hours: 0, minutes: 0, seconds: 0 });
  for (const date of ['invalid', '2020-01-01T00:00:00Z']) assert.deepEqual(getCountdown(date, now), { days: 0, hours: 0, minutes: 0, seconds: 0 });
});

test('calendar derives event day and month in the event timezone, Monday first', () => {
  const calendar = getEventCalendar('2027-06-30T22:30:00Z', 'Europe/Moscow');
  assert.equal(calendar.monthLabel, 'июль');
  assert.equal(calendar.days.filter((day) => day.isEventDay)[0].day, 1);
  assert.equal(calendar.days.filter((day) => day.day === null).length, 3);
  assert.equal(calendar.days.filter((day) => day.day !== null).length, 31);
  assert.equal(calendar.weekdays.length, 7);
});

test('calendar supports leap years and invalid optional date', () => {
  assert.equal(getEventCalendar('2028-02-29T15:00:00Z', 'UTC').days.filter((day) => day.day).length, 29);
  assert.deepEqual(getEventCalendar('no date').days, []);
  assert.equal(formatEventDate('no date'), '');
});

test('section visibility keeps stable ids and configured order without mutation', () => {
  const sections = [{ id: 'b', type: 'wishes' }, { id: 'a', type: 'cover', enabled: false }, { id: 'c', type: 'calendar', enabled: true }];
  assert.deepEqual(getVisibleSections(sections).map(({ id }) => id), ['b', 'c']);
  assert.equal(sections.length, 3);
});
