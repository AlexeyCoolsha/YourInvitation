import Heading from '@su/Heading/Heading';
import Paragraph from '@su/Paragraph/Paragraph';
import backdrop from '@sas/images/templates-banner-optimized.webp';
import styles from './TemplatesIntro.module.css';

function TemplatesIntro() {
  return (
    <section className={styles.root} aria-labelledby="templates-title">
      <img className={styles.backdrop} src={backdrop} width="1440" height="260" alt="" fetchPriority="high" />
      <div className={styles.content}>
        <Heading as="h1" id="templates-title" className={styles.heading}>Шаблоны</Heading>
        <Paragraph className={styles.description}>
          Выберите оформление, которое передаст настроение вашего события.
        </Paragraph>
      </div>
    </section>
  );
}

export default TemplatesIntro;
