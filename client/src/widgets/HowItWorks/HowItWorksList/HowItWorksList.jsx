import MotionGroup from '@su/MotionGroup/MotionGroup';
import HowItWorksStep from '../HowItWorksStep/HowItWorksStep';
import styles from './HowItWorksList.module.css';

function HowItWorksList({ steps, className }) {
  return (
    <MotionGroup as="ol" role="list" variant="stagger-reveal" className={[styles.root, className].filter(Boolean).join(' ')}>
      {steps.map((step, index) => (
        <HowItWorksStep key={step.id} number={index + 1} step={step} />
      ))}
    </MotionGroup>
  );
}

export default HowItWorksList;
