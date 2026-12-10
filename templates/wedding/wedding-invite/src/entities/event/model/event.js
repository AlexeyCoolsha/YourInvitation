// If the browser does not recognize the IANA zone, keep the wall time in the
// snapshot's explicit offset rather than silently using the visitor's zone.
function formatInEventZone(startsAt, locale, timeZone, options, method) {
  const instant = new Date(startsAt);
  if (!Number.isFinite(instant.getTime())) return null;
  try {
    return new Intl.DateTimeFormat(locale, { ...options, timeZone })[method](instant);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    const offset = /([+-])(\d{2}):(\d{2})$/.exec(startsAt);
    const minutes = offset ? (Number(offset[2]) * 60 + Number(offset[3])) * (offset[1] === '-' ? -1 : 1) : 0;
    return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' })[method](instant.getTime() + minutes * 60_000);
  }
}

export function formatEventDate(startsAt, timeZone = 'Europe/Moscow', locale = 'ru-RU', options = {}) {
  return formatInEventZone(startsAt, locale, timeZone, options, 'format') ?? '';
}

export function getCountdown(startsAt, now = Date.now()) {
  const target = Date.parse(startsAt);
  const total = Number.isFinite(target) ? Math.max(0, Math.floor((target - now) / 1000)) : 0;
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor(total / 3600) % 24,
    minutes: Math.floor(total / 60) % 60,
    seconds: total % 60,
  };
}

export function getEventCalendar(startsAt, timeZone = 'Europe/Moscow', locale = 'ru-RU') {
  const parts = formatInEventZone(startsAt, 'en-US', timeZone, { year: 'numeric', month: 'numeric', day: 'numeric' }, 'formatToParts');
  if (!parts) return { monthLabel: '', weekdays: [], days: [] };
  const value = (type) => Number(parts.find((part) => part.type === type).value);
  const year = value('year');
  const month = value('month') - 1;
  const eventDay = value('day');
  const firstDay = new Date(Date.UTC(year, month, 1));
  const offset = (firstDay.getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const weekdays = Array.from({ length: 7 }, (_, index) => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: 'short' }).format(new Date(Date.UTC(2024, 0, 1 + index))));
  const days = Array.from({ length: offset + count }, (_, index) => {
    const day = index < offset ? null : index - offset + 1;
    return { key: `${year}-${month + 1}-${index}`, day, isEventDay: day === eventDay };
  });
  return { monthLabel: formatEventDate(startsAt, timeZone, locale, { month: 'long' }), weekdays, days };
}
