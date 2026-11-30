import home from './assets/home.svg';
import templates from './assets/templates.svg';
import about from './assets/about.svg';
import contacts from './assets/contacts.svg';
import { siteRoutes } from '@s/config/siteRoutes';

const icons = { home, templates, about, contacts };

export const headerLinks = siteRoutes.filter(({ navigation }) => navigation !== false).map(({ id, path, label }) => ({
  to: path,
  label,
  icon: icons[id],
  end: path === '/',
}));
