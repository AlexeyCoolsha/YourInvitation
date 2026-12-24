import { useDarkTheme } from '@s/lib/useDarkTheme';
import espresso from '@sas/images/templates-espresso.webp';
import Heading from '@su/Heading/Heading';
import Paragraph from '@su/Paragraph/Paragraph';
import backdrop from '@sas/images/templates-banner-optimized.webp';
import styles from './TemplatesIntro.module.css';

function TemplatesIntro() {
  const dark = useDarkTheme();
  return (
    <section className={styles.root} aria-labelledby="templates-title">
      <img className={styles.backdrop} src={dark ? espresso : backdrop} width="1440" height="260" alt="" fetchPriority="high" />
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
