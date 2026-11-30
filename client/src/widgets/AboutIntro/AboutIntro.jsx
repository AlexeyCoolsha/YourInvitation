import Heading from '@su/Heading/Heading';
import Paragraph from '@su/Paragraph/Paragraph';
import styles from './AboutIntro.module.css';

function AboutIntro() {
  return (
    <section className={styles.root} aria-labelledby="about-title">
      <Paragraph className={styles.eyebrow}>О проекте</Paragraph>
      <Heading as="h1" id="about-title" className={styles.heading}>
        Проект, созданный с любовью к деталям
      </Heading>
      <Paragraph className={styles.description}>
        Для нас приглашение — это больше, чем дата и место. Это первое впечатление о событии,
        его настроение и тон. Оно становится частью истории и сохраняет ощущение важного дня.
        Поэтому мы создаем приглашения, в которых красота, смысл и внимание к деталям
        складываются в единое целое.
      </Paragraph>
    </section>
  );
}

export default AboutIntro;
