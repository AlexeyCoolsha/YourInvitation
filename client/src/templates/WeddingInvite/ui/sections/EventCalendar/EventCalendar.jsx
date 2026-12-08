import { formatEventDate, getEventCalendar } from '@invite/model/event';
import MotionReveal from '@invite/ui/components/MotionReveal/MotionReveal';
import ring from '../../../assets/images/Ring.svg';
import styles from './EventCalendar.module.css';

export default function EventCalendar({ id, event }) {
  const calendar = getEventCalendar(event.startsAt, event.timeZone, event.locale);
  if (!calendar.days.length) return null;
  return <MotionReveal as="section" id={id} className={styles.root} aria-label={formatEventDate(event.startsAt, event.timeZone, event.locale, { dateStyle: 'long' })}>
    <div className={styles.month}>{calendar.monthLabel}</div>
    <div className={styles.grid} aria-hidden="true">{calendar.weekdays.map((day, index) => <span key={index}>{day}</span>)}</div>
    <div className={styles.grid}>{calendar.days.map(day => <span key={day.key} className={styles.day} aria-current={day.isEventDay ? 'date' : undefined}>{day.isEventDay && <img src={ring} className={styles.ring} alt="" />}{day.day}</span>)}</div>
  </MotionReveal>;
}
