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
        <svg className={styles.icon} viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <rect x="2" y="5" width="16" height="11" rx="1.5" />
          <path d="m3 6 7 5 7-5M6 5V2h9v3" />
        </svg>
      )}
      {category.label}
    </button>
  );
}

export default TemplateCategoryButton;
