import { NavLink } from 'react-router';
import styles from './NavigationLink.module.css';

function NavigationLink({ to, label, icon, end }) {
  return (
    <NavLink to={to} end={end} className={styles.root}>
      <span className={styles.icon} style={{ '--nav-icon': `url("${icon}")` }} aria-hidden="true" />
      <span>{label}</span>
    </NavLink>
  );
}

export default NavigationLink;
