import phoneFrame from '@sas/images/template-tenderness-preview.png';
import styles from './PhoneMockup.module.css';

function PhoneMockup({ className, children }) {
  return (
    <div className={[styles.frame, className].filter(Boolean).join(' ')}>
      <div className={styles.screen}>{children}</div>
      <img
        className={styles.overlay}
        src={phoneFrame}
        width={941}
        height={1672}
        alt=""
        aria-hidden="true"
        decoding="async"
      />
    </div>
  );
}

export default PhoneMockup;
