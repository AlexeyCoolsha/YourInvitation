import { templates } from './model/templates';

export { templates };
export { default as TemplateCard } from './ui/TemplateCard/TemplateCard';
export { templateCategories } from './model/categories';

export function getTemplateBySlug(slug) {
  return typeof slug === 'string' ? templates.find((template) => template.slug === slug) : undefined;
}
export { useTemplateCatalog } from './model/useTemplateCatalog';
export { default as TemplateGrid } from './ui/TemplateGrid/TemplateGrid';
