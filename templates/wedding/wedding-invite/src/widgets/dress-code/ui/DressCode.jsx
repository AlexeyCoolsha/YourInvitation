import Heading from '@invite/shared/ui/Heading';
import Paragraph from '@invite/shared/ui/Paragraph';
import MotionReveal from '@invite/shared/ui/MotionReveal';
import styles from './DressCode.module.css';

export default function DressCode({ id, data = {} }) {
  const colors = data.colors || [];
  if (!data.text && !colors.length) return null;
  return <MotionReveal as="section" id={id} className={styles.root}>
    {(data.title || data.text) && <div className={styles.block}>
      {data.title && <Heading className={styles.title}>{data.title}</Heading>}
      {data.text && <Paragraph className={styles.text}>{data.text}</Paragraph>}
    </div>}
    {colors.length > 0 && <ul className={styles.palette} aria-label="Палитра дресс-кода">{colors.map((color, index) => <li key={index} className={styles.color} style={{ backgroundColor: color.value }} aria-label={color.label} title={color.label} />)}</ul>}
  </MotionReveal>;
}
