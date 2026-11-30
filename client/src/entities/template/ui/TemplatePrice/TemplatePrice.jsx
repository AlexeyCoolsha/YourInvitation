import Paragraph from '@su/Paragraph/Paragraph';
import styles from './TemplatePrice.module.css';

const formatRoubles = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
  useGrouping: false,
});

function TemplatePrice({ amount }) {
  return (
    <Paragraph className={styles.root}>
      <data value={amount}>{formatRoubles.format(amount)}</data>
    </Paragraph>
  );
}

export default TemplatePrice;
