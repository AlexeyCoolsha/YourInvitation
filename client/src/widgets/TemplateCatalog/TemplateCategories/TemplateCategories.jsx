import TemplateCategoryButton from '../TemplateCategoryButton/TemplateCategoryButton';
import styles from './TemplateCategories.module.css';

function TemplateCategories({ categories, selectedId, onSelect, resultsId }) {
  return (
    <div className={styles.root} role="group" aria-label="Категория приглашения">
      {categories.map((category) => (
        <TemplateCategoryButton
          key={category.id}
          category={category}
          selected={category.id === selectedId}
          onSelect={onSelect}
          resultsId={resultsId}
        />
      ))}
    </div>
  );
}

export default TemplateCategories;
