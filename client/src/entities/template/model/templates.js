import placeholder from '@sas/images/template-screen-placeholder.webp';

/**
 * @typedef {Object} Template
 * @property {string} id Stable key, independent of display name or list order.
 * @property {string} name
 * @property {number} price Amount in RUB; formatted only by TemplatePrice.
 * @property {string} categoryId One of templateCategories[].id.
 * @property {{src: string, srcSet?: string, width: number, height: number, alt: string, objectPosition?: string, isPlaceholder?: boolean}} preview Content-only image: never include a phone frame.
 * @property {string} [demoUrl] Add only when a real preview destination exists.
 */

const placeholderPreview = {
  src: placeholder,
  width: 480,
  height: 338,
  alt: 'Временная фотография вместо скриншота шаблона',
  objectPosition: 'center',
  isPlaceholder: true,
};

// Four sample slots reproduce the reference layout, not four finished products.
// Replace each entry with actual content and its screen-only screenshot later.
/** @type {Template[]} */
export const templates = Array.from({ length: 4 }, (_, index) => ({
  id: `tenderness-sample-${index + 1}`,
  name: 'Нежность',
  price: 2500,
  categoryId: 'wedding',
  preview: placeholderPreview,
}));
