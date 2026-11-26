import Heading from '../Heading/Heading';
import Paragraph from '../Paragraph/Paragraph';
import styles from './SectionHeading.module.css';

function SectionHeading({ id, eyebrow, children, className }) {
  return (
    <header className={[styles.root, className].filter(Boolean).join(' ')}>
      {eyebrow && <Paragraph className={styles.eyebrow}>{eyebrow}</Paragraph>}
      <Heading id={id}>{children}</Heading>
    </header>
  );
}

export default SectionHeading;
