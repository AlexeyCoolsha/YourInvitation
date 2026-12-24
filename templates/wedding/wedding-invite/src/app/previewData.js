const DAY = 86_400_000;

// WeddingInvite's sample schedule starts at 15:00 Moscow time.
export function createPreviewData(defaults, now) {
  const { timeZone, locale } = defaults.event;
  const date = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const part = (key) => date.find(({ type }) => type === key).value;
  const today = Date.UTC(+part('year'), +part('month') - 1, +part('day'));
  const target = today + 45 * DAY;
  const startsAt = new Date(target).toISOString().slice(0, 10) + 'T15:00:00+03:00';
  const deadline = new Intl.DateTimeFormat(locale, {
    timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric',
  }).format(target - 14 * DAY).replace(/ г\.$/, ' года');
  const sections = defaults.sections.map((section) => {
    if (section.type === 'calendar') return { ...section, data: {} };
    if (section.type !== 'attendance') return section;
    const text = section.data.text.replace(/до \d+ [а-яё]+ \d{4} года/u, 'до ' + deadline);
    return { ...section, data: { ...section.data, text } };
  });
  return { ...defaults, sections, event: { ...defaults.event, startsAt } };
}
