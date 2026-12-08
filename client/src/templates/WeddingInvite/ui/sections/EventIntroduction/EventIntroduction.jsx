import Heading from '@invite/ui/components/Heading/Heading';
import Paragraph from '@invite/ui/components/Paragraph/Paragraph';
import MotionReveal from '@invite/ui/components/MotionReveal/MotionReveal';
import styles from './EventIntroduction.module.css';

export default function EventIntroduction({ id, data = {} }) {
  if (!data.title && !data.text) return null;
  return <MotionReveal as="section" id={id} className={styles.root}>
    {data.title && <Heading className={styles.title}>{data.title}</Heading>}
    {data.text && <Paragraph className={styles.text}>{data.text}</Paragraph>}
  </MotionReveal>;
}
