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
      <ThemeToggle mobile={mobile} className={mobile ? navigationItemClass : styles.theme} />
    </nav>
  );
}

export default SiteNavigation;
