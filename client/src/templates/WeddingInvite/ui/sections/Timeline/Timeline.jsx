import Heading from '@invite/ui/components/Heading/Heading';
import Paragraph from '@invite/ui/components/Paragraph/Paragraph';
import MotionReveal from '@invite/ui/components/MotionReveal/MotionReveal';
import first from '../../../assets/images/timeline-decoration--first.svg';
import second from '../../../assets/images/timeline-decoration--second.svg';
import styles from './Timeline.module.css';

export default function Timeline({ id, data = {} }) {
  const items = (data.items || []).filter(item => item && (item.time || item.title || item.text));
  if (!items.length) return null;
  return <section id={id} className={styles.root}>
    {data.title && <Heading className={styles.title}>{data.title}</Heading>}
    <img src={first} alt="" className={styles.first} loading="lazy" aria-hidden="true" />
    <img src={second} alt="" className={styles.second} loading="lazy" aria-hidden="true" />
    <svg className={styles.stripe} viewBox="0 0 801 1464" fill="none" preserveAspectRatio="none" aria-hidden="true"><path d="M800.344 0.464339C589.178 84.7977 171.244 280.264 188.844 387.464C210.844 521.464 569.344 494.964 520.844 637.964C472.344 780.964 155.844 769.195 155.844 883.964C155.844 970.464 674.187 1261.86 698.844 1200.96C731.844 1119.46 558.344 1136.96 426.344 1200.96C320.744 1252.16 90.5111 1377.8 0.344391 1463.46" stroke="currentColor" pathLength="1" /></svg>
    <ol className={styles.list}>{items.map(item => <MotionReveal as="li" key={item.id} className={styles.item}>
      {item.time && <span className={styles.time}>{item.time}</span>}
      {item.title && <Heading as="h3" className={styles.itemTitle}>{item.title}</Heading>}
      {item.text && <Paragraph className={styles.text}>{item.text}</Paragraph>}
    </MotionReveal>)}</ol>
  </section>;
}
