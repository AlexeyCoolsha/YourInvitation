import Heading from '@invite/ui/components/Heading/Heading';
import Paragraph from '@invite/ui/components/Paragraph/Paragraph';
import MotionReveal from '@invite/ui/components/MotionReveal/MotionReveal';
import styles from './Location.module.css';

export default function Location({ id, data = {} }) {
  if (!data.name && !data.address && !data.image && !data.mapUrl) return null;
  return <MotionReveal as="section" id={id} className={styles.root}>
    {data.image && <img src={data.image} alt={data.name || ''} className={styles.image} width="700" height="420" loading="lazy" decoding="async" />}
    <div className={styles.card}>
      {data.title && <Heading className={styles.title}>{data.title}</Heading>}
      {(data.name || data.address) && <div className={styles.address}>{data.name && <Paragraph className={styles.name}>{data.name}</Paragraph>}{data.address && <Paragraph className={styles.text}>{data.address}</Paragraph>}</div>}
      {data.mapUrl && <div className={styles.buttonRow}><a className={styles.button} href={data.mapUrl} target="_blank" rel="noopener noreferrer">{data.mapLabel || 'Открыть карту'}</a></div>}
    </div>
  </MotionReveal>;
}
