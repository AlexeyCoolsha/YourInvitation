import { legalRoutes } from '../../../shared/config/legalRoutes.js';
import { release as initialRelease } from './versions/2026-11-30.1.js';

// Retain every published snapshot here; never silently substitute an unknown version.
export const legalReleases = { [initialRelease.version]: initialRelease };
export const currentLegalVersion = initialRelease.version;
export const currentLegalRelease = legalReleases[currentLegalVersion];

const requiredOperator = {
  legalName: 'Полное наименование / ФИО оператора',
  postalAddress: 'Почтовый адрес оператора',
  email: 'Email для обращений и отзыва согласия',
  siteUrl: 'Адрес сайта',
  registrationDetails: 'Регистрационные сведения либо отметка об их неприменимости',
};
const requiredOperation = {
  hostingAndStorage: 'Хостинг, базы данных и локализация',
  recipients: 'Получатели и лица, обрабатывающие данные по поручению',
  crossBorderTransfers: 'Фактическая трансграничная передача либо её отсутствие',
  implementedSecurity: 'Фактически реализованные меры защиты',
  technicalLogs: 'Технические журналы и cookies инфраструктуры',
  evidenceRetention: 'Срок и основание хранения доказательств согласия и обращений',
  applicationDeletion: 'Порядок и сроки уничтожения заявки после истечения согласия',
  contractRetention: 'Сроки хранения договорных документов либо неприменимость',
};

export function missingPublicationParameters(release = currentLegalRelease) {
  return [
    ...Object.entries(requiredOperator).filter(([key]) => !release.operator[key]?.trim()).map(([, label]) => label),
    ...Object.entries(requiredOperation).filter(([key]) => !release.operation[key]?.trim()).map(([, label]) => label),
  ];
}

export const legalDocumentsReady = currentLegalRelease.approved === true
  && missingPublicationParameters().length === 0;

export function getLegalDocument(kind, version = currentLegalVersion) {
  if (!Object.hasOwn(legalRoutes, kind) || !Object.hasOwn(legalReleases, version)) return null;
  const release = legalReleases[version];
  return { ...legalRoutes[kind], ...release[kind], version: release.version, updatedAt: release.updatedAt, approved: release.approved, missingParameters: missingPublicationParameters(release) };
}

export function legalDocumentHref(kind, version = currentLegalVersion) {
  return `${legalRoutes[kind].path}?version=${encodeURIComponent(version)}`;
}
