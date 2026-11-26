import { Link } from 'react-router';
import logoImg from '@sas/images/logo-mark.webp';
import logoTextImg from '@sas/images/logo-text.svg';
import './Logo.css';

function Logo() {
  return (
    <Link className="logo" to="/" aria-label="Твоё приглашение — главная">
      <img src={logoImg} width="37" height="48" alt="" className="logo__image" />
      <img src={logoTextImg} width="80" height="5" alt="" className="logo__image--text" />
    </Link>
  );
}

export default Logo;
