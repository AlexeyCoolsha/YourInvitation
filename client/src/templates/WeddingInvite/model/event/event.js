/** Invitation dates are ISO 8601 instants with an explicit UTC offset.
 * Presentation always uses the event's IANA time zone, never the visitor's zone.
 */
export function formatEventDate(startsAt, timeZone = 'Europe/Moscow', locale = 'ru-RU', options = {}) {
  const date = new Date(startsAt);
  if (!Number.isFinite(date.getTime())) return '';
  return new Intl.DateTimeFormat(locale, { ...options, timeZone }).format(date);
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
  const instant = new Date(startsAt);
  if (!Number.isFinite(instant.getTime())) return { monthLabel: '', weekdays: [], days: [] };
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(instant);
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

/** Supported visible sections keep their order and stable identity from persisted data. */
export function getVisibleSections(sections = []) {
  return sections.filter((section) => section && section.enabled !== false && section.id && section.type);
}

/**
 * @typedef {Object} Invitation
 * @property {number} version Data contract version (currently 1).
 * @property {string} id Stable invitation identity.
 * @property {string} templateId Registered visual design identity.
 * @property {{title:string,type:string,startsAt:string,timeZone:string,locale:string,participants:Array<{id:string,name:string}>}} event
 * @property {Array<{id:string,type:string,enabled?:boolean,variant?:string,data:Object}>} sections Ordered, JSON-serializable section data.
 * @property {Object} [theme] Design-specific allowlisted color/font settings; never executable CSS.
 *
 * Resources are URL strings. Data must not contain components, callbacks or Date objects.
 * Actions (e.g. attendance delivery) belong to composition adapters, not this contract.
 */
export const invitationContractVersion = 1;
