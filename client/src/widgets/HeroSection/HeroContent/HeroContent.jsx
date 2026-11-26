import { Link } from 'react-router';
import Button from '@su/Button/Button';
import Heading from '@su/Heading/Heading';
import Paragraph from '@su/Paragraph/Paragraph';
import styles from './HeroContent.module.css';

function HeroContent({ headingId }) {
  return (
    <div className={styles.root}>
      <Paragraph className={styles.eyebrow}>Электронные приглашения</Paragraph>
      <Heading as="h1" id={headingId} className={styles.heading}>
        Твое приглашение —<br />{' '}
        первое впечатление<br />{' '}
        о событии
      </Heading>
      <Paragraph className={styles.description}>
        Персональное электронное приглашение с деталями вашего события, музыкой и особым
        настроением. Выберите готовый шаблон или закажите индивидуальный дизайн
      </Paragraph>
      <Button as={Link} to="/templates" className={styles.cta}>
        Выбрать шаблон
      </Button>
      <Paragraph className={styles.caption}>Одной ссылкой — в любую точку мира</Paragraph>
    </div>
  );
}

export default HeroContent;
