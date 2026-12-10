import Heading from '@invite/shared/ui/Heading';
import Paragraph from '@invite/shared/ui/Paragraph';
import MotionReveal from '@invite/shared/ui/MotionReveal';
import { getImage } from '@invite/shared/config/media.js';
import styles from './Location.module.css';

function getMapLink(value) {
  if (!value) return null;
  try {
    const link = new URL(value);
    return link.protocol === 'https:' && !link.username && !link.password ? link.href : null;
  } catch {
    return null;
  }
}

export default function Location({ id, data }) {
  const image = getImage(data.image);
  const link = getMapLink(data.mapUrl);

  return (
    <MotionReveal as="section" id={id} className={styles.root}>
      {image && <img src={image} alt={data.name} className={styles.image} width="700" height="420" loading="lazy" decoding="async" />}
      <div className={styles.card}>
        <Heading className={styles.title}>{data.title}</Heading>
        <div className={styles.address}>
          <Paragraph className={styles.name}>{data.name}</Paragraph>
          <Paragraph className={styles.text}>{data.address}</Paragraph>
        </div>
        {link && <div className={styles.buttonRow}>
          <a className={styles.button} href={link} target="_blank" rel="noopener noreferrer">{data.mapLabel || 'Открыть карту'}</a>
        </div>}
      </div>
    </MotionReveal>
  );
}
