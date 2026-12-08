import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { legalRoutes } from '@s/config/legalRoutes';

const titles = {
  '/': 'Твоё приглашение — главная',
  '/templates': 'Шаблоны — Твоё приглашение',
  '/about': 'О проекте — Твоё приглашение',
  '/contacts': 'Контакты — Твоё приглашение',
  ...Object.fromEntries(Object.values(legalRoutes).map(({ path, label }) => [path, `${label} — Твоё приглашение`])),
};

function PageTitle({ title } = {}) {
  const { pathname } = useLocation();

  useEffect(() => {
    const normalized = pathname.replace(/\/+$/, '') || '/';
    document.title = title ?? titles[normalized] ?? 'Твоё приглашение';
  }, [pathname, title]);

  return null;
}

export default PageTitle;
