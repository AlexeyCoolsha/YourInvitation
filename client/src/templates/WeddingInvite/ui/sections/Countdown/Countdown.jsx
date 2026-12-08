import { Fragment } from 'react';
import { useEventCountdown } from '@invite/model/event';
import Heading from '@invite/ui/components/Heading/Heading';
import MotionReveal from '@invite/ui/components/MotionReveal/MotionReveal';
import styles from './Countdown.module.css';

export default function Countdown({ id, data = {}, event }) {
  const values = useEventCountdown(event.startsAt);
  return <MotionReveal as="section" id={id} className={styles.root}>
    {data.title && <Heading className={styles.title}>{data.title}</Heading>}
    <div className={styles.countdown}>
      {data.label && <div className={styles.label}>{data.label}</div>}
      <div className={styles.timer} role="timer" aria-label={data.title}>{Object.entries(values).map(([key, value], index) => <Fragment key={key}>
        {index > 0 && <span className={styles.separator} aria-hidden="true">:</span>}
        <div className={styles.unit}><span className={styles.value}>{String(value).padStart(2, '0')}</span><span className={styles.unitLabel}>{data.labels?.[key] || key}</span></div>
      </Fragment>)}</div>
    </div>
  </MotionReveal>;
}
