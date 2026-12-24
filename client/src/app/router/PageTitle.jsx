import { useDocumentTitle } from '@s/lib/useDocumentTitle';
import { useLocation } from 'react-router';
import { legalRoutes } from '@s/config/legalRoutes';
import { normalizePathname } from '@s/config/siteRoutes';

const titles = {
  '/': 'Твоё приглашение — главная',
  '/templates': 'Шаблоны — Твоё приглашение',
  '/about': 'О проекте — Твоё приглашение',
  '/contacts': 'Контакты — Твоё приглашение',
  ...Object.fromEntries(Object.values(legalRoutes).map(({ path, label }) => [path, `${label} — Твоё приглашение`])),
};

function PageTitle() {
  const { pathname } = useLocation();

  const normalized = normalizePathname(pathname);
  useDocumentTitle(titles[normalized] ?? 'Твоё приглашение');

  return null;
}

export default PageTitle;
