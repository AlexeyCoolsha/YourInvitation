import { useState } from 'react';
import { getVisibleSections } from '@invite/model/event';
import EventIntroduction from '../sections/EventIntroduction/EventIntroduction';
import Cover from '../sections/Cover/Cover';
import EventCalendar from '../sections/EventCalendar/EventCalendar';
import Location from '../sections/Location/Location';
import Timeline from '../sections/Timeline/Timeline';
import DressCode from '../sections/DressCode/DressCode';
import Attendance from '../sections/Attendance/Attendance';
import Wishes from '../sections/Wishes/Wishes';
import Countdown from '../sections/Countdown/Countdown';
import styles from './WeddingInvite.module.css';

const components = { introduction: EventIntroduction, cover: Cover, calendar: EventCalendar, location: Location, timeline: Timeline, 'dress-code': DressCode, attendance: Attendance, wishes: Wishes, countdown: Countdown };

export default function WeddingInvite({ invitation, attendanceAdapter }) {
  const [opened, setOpened] = useState(false);
  if (!invitation?.event) return null;
  const sections = getVisibleSections(invitation.sections);
  const waitingForOpen = !opened && sections.some(section => section.type === 'cover');
  const theme = invitation.theme || {};
  const color = value => /^#[0-9a-f]{6}$/i.test(value || '') ? value : undefined;
  const themeStyle = {
    '--invite-accent': color(theme.accent),
    '--invite-paper': color(theme.background),
    '--invite-text': color(theme.text),
    '--invite-font': theme.font === 'system' ? 'Arial, sans-serif' : undefined,
  };
  return (
    <div className={styles.root} style={themeStyle} data-opening={waitingForOpen || undefined}>
      <div className={styles.paper}>
        {sections.filter(section => !waitingForOpen || section.type === 'cover').map(section => {
          const Component = components[section.type];
          if (Component) return <Component key={section.id} id={section.id} data={section.data} event={invitation.event} music={invitation.music} attendanceAdapter={attendanceAdapter} onOpen={() => setOpened(true)} />;
          return null;
        })}
      </div>
    </div>
  );
}
