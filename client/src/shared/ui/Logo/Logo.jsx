import { Link } from 'react-router';
import logoImg from '@sas/images/logo-mark.webp';
import './Logo.css';

function Logo() {
  return (
    <Link className="logo" to="/" aria-label="Твоё приглашение — главная">
      <img src={logoImg} width="37" height="48" alt="" className="logo__image" />
      <span className="logo__text">Твоё приглашение</span>
    </Link>
  );
}

export default Logo;
