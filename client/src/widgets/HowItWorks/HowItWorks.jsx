import { useId } from 'react';
import MotionReveal from '@su/MotionReveal/MotionReveal';
import SectionHeading from '@su/SectionHeading/SectionHeading';
import HowItWorksList from './HowItWorksList/HowItWorksList';
import { invitationSteps } from './invitationSteps';
import styles from './HowItWorks.module.css';

function HowItWorks() {
  const headingId = useId();

  return (
    <section className={styles.root} aria-labelledby={headingId}>
      <MotionReveal variant="fade-in-up">
        <SectionHeading id={headingId} eyebrow="как это работает" className={styles.heading}>
          Всего четыре простых шага
        </SectionHeading>
      </MotionReveal>
      <HowItWorksList steps={invitationSteps} className={styles.steps} />
    </section>
  );
}

export default HowItWorks;
