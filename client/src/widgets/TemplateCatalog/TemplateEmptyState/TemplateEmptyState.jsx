import Heading from '@su/Heading/Heading';
import Paragraph from '@su/Paragraph/Paragraph';
import styles from './TemplateEmptyState.module.css';

function TemplateEmptyState() {
  return (
    <div className={styles.root}>
      <Heading as="h2">Шаблоны скоро появятся</Heading>
      <Paragraph>Мы готовим оформление для этой категории. Пока посмотрите раздел «Свадьба».</Paragraph>
    </div>
  );
}

export default TemplateEmptyState;
