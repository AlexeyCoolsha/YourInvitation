import { useEffect, useState } from 'react';
import { useInvitation } from '@your-invitation/template-sdk';
import { Cover } from '@invite/widgets/cover';
import { EventIntroduction } from '@invite/widgets/event-introduction';
import { EventCalendar } from '@invite/widgets/event-calendar';
import { Location } from '@invite/widgets/location';
import { Timeline } from '@invite/widgets/timeline';
import { DressCode } from '@invite/widgets/dress-code';
import { Attendance } from '@invite/widgets/attendance';
import { Wishes } from '@invite/widgets/wishes';
import { Countdown } from '@invite/widgets/countdown';
import { getPresentation, getThemeStyle } from '../model/sections.js';
import styles from './InvitationPage.module.css';

const widgets = {
  cover: Cover, introduction: EventIntroduction, calendar: EventCalendar, location: Location,
  timeline: Timeline, 'dress-code': DressCode, attendance: Attendance, wishes: Wishes, countdown: Countdown,
};

export function InvitationPage() {
  const { data: { event, sections, theme, music } } = useInvitation();
  const [opened, setOpened] = useState(false);
  const { hasCover, opening, visible } = getPresentation(sections, opened);
  useEffect(() => { document.title = event.title; }, [event.title]);

  return (
    <main className={styles.root} style={getThemeStyle(theme)} data-opening={opening || undefined}>
      <div className={styles.paper}>
        {!hasCover && <h1 className={styles.visuallyHidden}>{event.title}</h1>}
        {visible.map(({ type, data }) => {
          if (type === 'cover') {
            return <Cover key={type} id={type} data={data} event={event} music={music} opened={opened} onOpen={() => setOpened(true)} />;
          }
          const Widget = widgets[type];
          return <Widget key={type} id={type} data={data} event={event} />;
        })}
      </div>
    </main>
  );
}
