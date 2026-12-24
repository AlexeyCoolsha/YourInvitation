import { useDarkTheme } from '@s/lib/useDarkTheme';
import espresso from '@sas/images/story-espresso.webp';
import Heading from '@su/Heading/Heading';
import Paragraph from '@su/Paragraph/Paragraph';
import storyImage from '@sas/images/project-story-optimized.webp';
import styles from './ProjectStory.module.css';

function ProjectStory() {
  const dark = useDarkTheme();
  return (
    <section className={styles.root} aria-labelledby="story-title">
      <div className={styles.inner}>
        <img className={styles.image} src={dark ? espresso : storyImage} width="540" height="405"
          alt="Свадебное приглашение — начало истории проекта" decoding="async" fetchPriority="high" />
        <div className={styles.content}>
          <Heading id="story-title" className={styles.heading}>Как все началось</Heading>
          <Paragraph className={styles.paragraph}>
            Проект начался с нашей собственной свадьбы. Когда мы искали приглашение для себя,
            нам не удалось найти тот вариант, который действительно откликнулся бы.
            Тогда мы решили создать его самостоятельно.
          </Paragraph>
          <Paragraph className={styles.paragraph}>
            Этот процесс оказался для нас особенным. Нам понравилось не только работать над
            приглашением, но и видеть результат, получать отклик от гостей и замечать, как такая
            деталь помогает задать настроение всему событию. Так появилась идея делиться этим
            с другими и создавать приглашения, которые становятся красивым началом важного дня.
          </Paragraph>
        </div>
      </div>
    </section>
  );
}

export default ProjectStory;
