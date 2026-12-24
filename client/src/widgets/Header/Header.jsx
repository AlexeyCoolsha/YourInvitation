import { Link } from 'react-router';
import ThemeToggle from '@/features/theme-toggle';
import Button from '@su/Button';
import Logo from '@su/Logo';
import Wrapper from '@su/Wrapper';
import styles from './Header.module.css';

function Header({ navigation, hideOnMobile = false }) {
  return (
    <header className={[styles.root, hideOnMobile && styles.hideOnMobile].filter(Boolean).join(' ')}>
      <Wrapper>
        <div className={styles.inner}>
          <Logo />
          {navigation}
          <div className={styles.actions}>
            {navigation && <ThemeToggle />}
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
