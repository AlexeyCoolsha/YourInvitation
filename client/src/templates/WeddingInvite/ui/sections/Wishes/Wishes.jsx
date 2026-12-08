import Heading from '@invite/ui/components/Heading/Heading';
import Paragraph from '@invite/ui/components/Paragraph/Paragraph';
import MotionReveal from '@invite/ui/components/MotionReveal/MotionReveal';
import decoration from '../../../assets/images/wishes-card-decoration.svg';
import styles from './Wishes.module.css';

export default function Wishes({ id, data = {} }) {
  const items = (data.items || []).filter(item => item && (item.title || item.text));
  if (!items.length) return null;
  return <section id={id} className={styles.root}>
    {data.title && <Heading className={styles.title}>{data.title}</Heading>}
    <div className={styles.cards}>{items.map((item, index) => <MotionReveal as="article" className={styles.card} key={item.id}>
      {index === 0 && <img className={styles.decoration} src={decoration} alt="" aria-hidden="true" loading="lazy" />}
      {item.title && <Heading as="h3" className={styles.cardTitle}>{item.title}</Heading>}
      {item.text && <Paragraph className={styles.text}>{item.text}</Paragraph>}
    </MotionReveal>)}</div>
  </section>;
}
