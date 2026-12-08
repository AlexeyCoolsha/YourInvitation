import placeholder from '@sas/images/template-screen-placeholder.webp';
import weddingPreview from '../assets/wedding-invite-preview.webp';

/**
 * @typedef {Object} Template
 * @property {string} id Stable key, independent of display name or list order.
 * @property {string} [slug] Public URL segment, independent of the registry ID.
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

// One finished invitation, followed by three explicitly unfinished demo slots.
/** @type {Template[]} */
export const templates = [
  {
    id: 'wedding-invite',
    slug: 'wedding-invite',
    name: 'Тёплая история',
    price: 2500,
    categoryId: 'wedding',
    demoUrl: '/templates/wedding-invite/',
    preview: {
      src: weddingPreview,
      width: 375,
      height: 588,
      alt: 'Первый экран приглашения «Тёплая история»',
      objectPosition: 'center top',
    },
  },
  ...Array.from({ length: 3 }, (_, index) => ({
    id: `tenderness-sample-${index + 2}`,
    name: 'Нежность',
    price: 2500,
    categoryId: 'wedding',
    preview: placeholderPreview,
  })),
];
