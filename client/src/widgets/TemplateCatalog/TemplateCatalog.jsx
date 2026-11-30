import { useId, useState } from 'react';
import { templateCategories } from '@/entities/template/model/categories';
import { templates } from '@/entities/template/model/templates';
import TemplateCategories from './TemplateCategories/TemplateCategories';
import TemplateEmptyState from './TemplateEmptyState/TemplateEmptyState';
import TemplateGrid from './TemplateGrid/TemplateGrid';
import styles from './TemplateCatalog.module.css';

function TemplateCatalog() {
  const [categoryId, setCategoryId] = useState(templateCategories[0].id);
  const resultsId = useId();
  const visibleTemplates = templates.filter((template) => template.categoryId === categoryId);
  const selectedCategory = templateCategories.find((category) => category.id === categoryId);

  return (
    <section className={styles.root} aria-label="Каталог шаблонов">
      <TemplateCategories categories={templateCategories} selectedId={categoryId} onSelect={setCategoryId} resultsId={resultsId} />
      <div id={resultsId} className={styles.results}>
        <span className={styles.status} role="status">
          {selectedCategory.label}: {visibleTemplates.length > 0 ? `показано ${visibleTemplates.length}` : 'шаблонов пока нет'}
        </span>
        {visibleTemplates.length > 0
          ? <TemplateGrid templates={visibleTemplates} />
          : <TemplateEmptyState />}
      </div>
    </section>
  );
}

export default TemplateCatalog;
