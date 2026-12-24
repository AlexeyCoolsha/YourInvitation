import { legalRoutes } from './legalRoutes';

export const siteRoutes = [
  { id: 'home', path: '/', label: 'Главная' },
  { id: 'templates', path: '/templates', label: 'Шаблоны' },
  { id: 'about', path: '/about', label: 'О проекте' },
  { id: 'contacts', path: '/contacts', label: 'Контакты' },
  ...Object.values(legalRoutes),
];

export const navigationRoutes = siteRoutes.filter(({ navigation }) => navigation !== false);

export function normalizePathname(pathname) {
  return pathname.replace(/\/+$/, '').toLowerCase() || '/';
}

export function getRouteDirection(from, to) {
  const order = (pathname) => siteRoutes.findIndex((route) => route.path === normalizePathname(pathname));
  const previous = order(from);
  const next = order(to);
  return previous < 0 || next < 0 ? 0 : Math.sign(next - previous);
}
