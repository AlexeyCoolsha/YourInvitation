import { useId, useState } from 'react';
import styles from './Session.module.css';

export default function PasswordField({ name = 'password', label = 'Пароль', creating = false }) {
  const [visible, setVisible] = useState(false);
  const id = useId();
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.password}>
        <input id={id} name={name} type={visible ? 'text' : 'password'} required maxLength={256}
          minLength={creating ? 15 : undefined} autoComplete={creating ? 'new-password' : 'current-password'} />
        <button type="button" className={styles.eye} aria-controls={id}
          aria-label={(visible ? 'Скрыть ' : 'Показать ') + (name === 'repeat' ? 'повтор пароля' : 'пароль')}
          onClick={() => setVisible(value => !value)}>
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
            <circle cx="12" cy="12" r="3" />
            {visible && <path d="M3 3l18 18" />}
          </svg>
        </button>
      </div>
    </div>
  );
}
