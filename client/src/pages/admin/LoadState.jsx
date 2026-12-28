import Button from '@su/Button';
import styles from './Admin.module.css';

export default function LoadState({ resource }) {
  if (!resource.failed) return <p role="status">Загрузка…</p>;
  return <div className={styles.actions}>
    <p role="alert">Не удалось загрузить данные.</p>
    <Button onClick={resource.reload}>Повторить</Button>
  </div>;
}
