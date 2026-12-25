import { Link } from 'react-router';
import { legalRoutes } from '@s/config/legalRoutes';
import Wrapper from '@su/Wrapper';
import styles from './Footer.module.css';

const documents = [legalRoutes.privacy, legalRoutes.consent];

function Footer() {
  return (
    <footer className={styles.footer}>
      <Wrapper>
        <div className={styles.content}>
          <p className={styles.brand}>Твоё приглашение</p>
          <ul className={styles.links}>
            {documents.map(({ path, label }) => (
              <li key={path}><Link to={path}>{label}</Link></li>
            ))}
          </ul>
        </div>
      </Wrapper>
    </footer>
  );
}

export default Footer;
