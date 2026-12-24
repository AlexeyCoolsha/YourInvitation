import { css } from '@invite/shared/styles/classes.js';
import { getEventCalendar } from '@invite/entities/event';
import ring from '@invite/shared/assets/images/Ring.svg';

function CalendarDay({ day, marked }) {
  return (
    <span
      className={css(
        'calendar-extended__day',
        marked && 'calendar-extended__day--marked calendar-extended__day--ring',
      )}
      aria-current={marked ? 'date' : undefined}
    >
      {marked && (
        <span className={css('calendar-extended__marker')} aria-hidden="true">
          <img className={css('calendar-extended__marker-image')} src={ring} alt="" />
        </span>
      )}
      {day}
    </span>
  );
}
export default function EventCalendar({ id, event, data }) {
  const { monthLabel, weekdays, days } = getEventCalendar(event.startsAt, event.timeZone, event.locale);
  return (
    <div id={id} className={css('calendar-extended')} aria-label="Календарь">
      <div className={css('calendar-extended__month')}>
        {monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1)}
      </div>
      <div className={css('calendar-extended__grid calendar-extended__grid--weekdays')} aria-hidden="true">
        {weekdays.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div className={css('calendar-extended__grid calendar-extended__grid--dates')}>
        {days.map((day) => (
          <CalendarDay
            key={day.key}
            day={day.day}
            marked={data.markedDay ? day.day === data.markedDay : day.isEventDay}
          />
        ))}
      </div>
    </div>
  );
}
