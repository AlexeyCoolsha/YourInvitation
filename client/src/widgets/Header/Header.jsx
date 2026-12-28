import { Link } from 'react-router';
import { SessionActions } from '@/features/session';
import ThemeToggle from '@/features/theme-toggle';
import Button from '@su/Button';
import Logo from '@su/Logo';
import Wrapper from '@su/Wrapper';
import styles from './Header.module.css';

function Header({ navigation, compactOnMobile = false }) {
  return (
    <header className={[styles.root, compactOnMobile && styles.compactOnMobile].filter(Boolean).join(' ')}>
      <Wrapper>
        <div className={styles.inner}>
          <Logo />
          {navigation}
          <div className={styles.actions}>
            {import.meta.env.VITE_STATIC_ONLY !== 'true' && <SessionActions />}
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
