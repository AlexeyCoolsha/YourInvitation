import { headerLinks } from '../headerLinks';
import HeaderNavigationLink from '../HeaderNavigationLink/HeaderNavigationLink';
import ThemeToggle from '../ThemeToggle';
import styles from './HeaderNavigation.module.css';

function HeaderNavigation({ mobile = false }) {
  return (
    <nav className={styles.root} aria-label="Основная навигация">
      {headerLinks.map((link) => (
        <HeaderNavigationLink key={link.to} {...link} />
      ))}
      <ThemeToggle mobile={mobile} />
    </nav>
  );
}

export default HeaderNavigation;
