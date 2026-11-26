import { headerLinks } from '../headerLinks';
import HeaderNavigationLink from '../HeaderNavigationLink/HeaderNavigationLink';
import styles from './HeaderNavigation.module.css';

function HeaderNavigation() {
  return (
    <nav className={styles.root} aria-label="Основная навигация">
      {headerLinks.map((link) => (
        <HeaderNavigationLink key={link.to} {...link} />
      ))}
    </nav>
  );
}

export default HeaderNavigation;
