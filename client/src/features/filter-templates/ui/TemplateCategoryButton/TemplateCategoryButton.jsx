import Button from '@su/Button';
import styles from './TemplateCategoryButton.module.css';

function TemplateCategoryButton({ category, selected, onSelect, resultsId }) {
  return (
    <Button variant="unstyled"
      type="button"
      className={styles.root}
      aria-pressed={selected}
      aria-controls={resultsId}
      onClick={() => onSelect(category.id)}
    >
      {category.kind === 'print' && (
        <span className={styles.icon} aria-hidden="true" />
      )}
      {category.label}
    </Button>
  );
}

export default TemplateCategoryButton;
