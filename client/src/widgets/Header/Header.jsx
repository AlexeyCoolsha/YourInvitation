import { Link } from 'react-router';
import Button from '@su/Button/Button';
import Logo from '@su/Logo/Logo';
import Wrapper from '@su/Wrapper/Wrapper';
import HeaderNavigation from './HeaderNavigation/HeaderNavigation';
import ThemeToggle from './ThemeToggle';
import styles from './Header.module.css';

function Header({ showNavigation = true, hideOnMobile = false }) {
  return (
    <header className={[styles.root, hideOnMobile && styles.hideOnMobile].filter(Boolean).join(' ')}>
      <Wrapper>
        <div className={styles.inner}>
          <Logo />
          {showNavigation && <HeaderNavigation />}
          <div className={styles.actions}>
            {showNavigation && <ThemeToggle />}
            <Button as={Link} to="/contacts" className={styles.orderAction}>
              заказать приглашение
            </Button>
          </div>
        </div>
      </Wrapper>
    </header>
  );
}

export default Header;
