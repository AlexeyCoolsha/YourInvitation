import { useId, useState } from 'react';
import { TemplateGrid, useTemplateCatalog } from '@/entities/template';
import TemplateCategories from '@/features/filter-templates';
import EmptyState from '@su/EmptyState';
import Button from '@su/Button';
import styles from './TemplateCatalog.module.css';

function TemplateCatalog() {
  const [selectedId, setCategoryId] = useState();
  const { catalog, retry } = useTemplateCatalog();
  const resultsId = useId();
  if (!catalog) return <div className={styles.root} role="status">Загружаем шаблоны…</div>;
  if (catalog.error) return (
    <div className={styles.root}>
      <p role="alert">Не удалось загрузить шаблоны.</p>
      <Button variant="unstyled" onClick={retry}>Попробовать снова</Button>
    </div>
  );
  const { categories: templateCategories, templates } = catalog;
  const empty = <EmptyState title="Шаблоны скоро появятся">Мы готовим оформление для этой категории.</EmptyState>;
  if (!templateCategories.length) return <div className={styles.root}>{empty}</div>;
  const categoryId = selectedId ?? templateCategories[0].id;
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
          : empty}
      </div>
    </section>
  );
}

export default TemplateCatalog;
