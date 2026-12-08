import Heading from '@su/Heading/Heading';
import MotionInteraction from '@su/MotionInteraction/MotionInteraction';
import TemplatePreview from '../TemplatePreview/TemplatePreview';
import TemplatePrice from '../TemplatePrice/TemplatePrice';
import styles from './TemplateCard.module.css';

function TemplateCard({ template, priority = false }) {
  const { name, price, preview, demoUrl } = template;

  return (
    <MotionInteraction
      as={demoUrl ? 'a' : 'article'}
      href={demoUrl || undefined}
      aria-label={demoUrl ? `Посмотреть шаблон «${name}»` : undefined}
      variant="soft-lift"
      className={styles.root}
    >
      <TemplatePreview preview={preview} priority={priority} />
      <footer className={styles.footer}>
        <Heading as="h2" className={styles.name}>
          {name}
        </Heading>
        <TemplatePrice amount={price} />
      </footer>
    </MotionInteraction>
  );
}

export default TemplateCard;
