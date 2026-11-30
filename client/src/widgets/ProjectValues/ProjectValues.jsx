import Heading from '@su/Heading/Heading';
import Paragraph from '@su/Paragraph/Paragraph';
import styles from './ProjectValues.module.css';

const values = [
  {
    title: 'Настроение',
    text: 'Нам важно, чтобы приглашение выглядело красиво и цельно. Оно может быть сдержанным, ярким, нежным или праздничным — главное, чтобы оформление передавало настроение события и оставляло правильное впечатление.',
  },
  {
    title: 'Внимание к деталям',
    text: 'Мы внимательно относимся к тому, как все выглядит вместе: текст, композиция, акценты и подача. Именно детали делают приглашение не просто красивым, а цельным и запоминающимся.',
  },
  {
    title: 'Легкость',
    text: 'Приглашение легко открыть по ссылке и отправить близким в привычном мессенджере. Нам важно, чтобы знакомство с ним было простым, понятным и приятным для каждого гостя.',
  },
];

function ProjectValues() {
  return (
    <section className={styles.root} aria-labelledby="values-title">
      <Heading id="values-title" className={styles.heading}>Что для нас важно</Heading>
      <ul className={styles.list}>
        {values.map(({ title, text }) => (
          <li key={title} className={styles.card}>
            <Heading as="h3" className={styles.cardTitle}>{title}</Heading>
            <Paragraph className={styles.description}>{text}</Paragraph>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default ProjectValues;
