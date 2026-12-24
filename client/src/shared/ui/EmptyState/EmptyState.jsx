import Heading from '@su/Heading';
import Paragraph from '@su/Paragraph';
import styles from './EmptyState.module.css';

function EmptyState({ title, children }) {
  return (
    <div className={styles.root}>
      <Heading as="h2">{title}</Heading>
      <Paragraph>{children}</Paragraph>
    </div>
  );
}

export default EmptyState;
