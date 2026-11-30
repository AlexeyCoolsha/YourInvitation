import styles from './TemplateCategoryButton.module.css';

function TemplateCategoryButton({ category, selected, onSelect, resultsId }) {
  return (
    <button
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
    </button>
  );
}

export default TemplateCategoryButton;
