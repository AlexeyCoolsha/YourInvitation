import { Fragment } from 'react';
import Heading from '@su/Heading/Heading';
import Paragraph from '@su/Paragraph/Paragraph';
import StepIllustration from '../StepIllustration/StepIllustration';
import StepNumber from '../StepNumber/StepNumber';
import styles from './HowItWorksStep.module.css';

function HowItWorksStep({ number, step }) {
  return (
    <li className={styles.root}>
      <StepNumber number={number} />
      <StepIllustration {...step.icon} />
      <Heading as="h3" className={styles.title}>{step.title}</Heading>
      <Paragraph className={styles.description}>
        {step.description.map(([text, breakAfter], index) => (
          <Fragment key={text}>
            {index > 0 && ' '}{text}
            {breakAfter && <br className={styles[breakAfter]} />}
          </Fragment>
        ))}
      </Paragraph>
    </li>
  );
}

export default HowItWorksStep;
