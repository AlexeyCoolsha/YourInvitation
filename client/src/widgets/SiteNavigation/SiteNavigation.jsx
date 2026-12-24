import { navigationLinks } from './navigationLinks';
import NavigationLink, { navigationItemClass } from '@su/NavigationLink';
import ThemeToggle from '@/features/theme-toggle';
import styles from './SiteNavigation.module.css';

function SiteNavigation({ mobile = false }) {
  return (
    <nav className={styles.root} aria-label="Основная навигация">
      {navigationLinks.map((link) => (
        <NavigationLink key={link.to} {...link} />
      ))}
      {mobile && <ThemeToggle mobile className={navigationItemClass} />}
    </nav>
  );
}

export default SiteNavigation;
