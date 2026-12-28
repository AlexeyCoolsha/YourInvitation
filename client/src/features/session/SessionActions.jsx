import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import Button from '@su/Button';
import LoginForm from './LoginForm';
import { useSession } from './useSession';
import styles from './Session.module.css';

function LoginDialog({ session, dismiss }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    dialog.querySelector('input')?.focus();
    return () => dialog.close();
  }, []);

  return createPortal(
    <dialog
      ref={ref}
      role="dialog"
      aria-labelledby="login-heading"
      className={styles.dialog}
      onCancel={dismiss}
      onClick={event => {
        if (event.target === event.currentTarget) dismiss();
      }}
    >
      <div className={styles.content}>
        <Button variant="unstyled" className={styles.close} aria-label="Закрыть" onClick={dismiss}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <path d="M5 5l14 14M19 5 5 19" />
          </svg>
        </Button>
        {session.status === 'logoutFailed' ? (
          <>
            <h2 id="login-heading">Выход из аккаунта</h2>
            <p role="alert">Сервер не подтвердил выход.</p>
            <Button onClick={session.logout}>Повторить выход</Button>
          </>
        ) : (
          <LoginForm login={session.login}>
            <h2 id="login-heading">Вход в аккаунт</h2>
            {session.status === 'offline' &&
              <p role="alert">Не удалось проверить сессию. Проверьте подключение и попробуйте войти снова.</p>}
          </LoginForm>
        )}
      </div>
    </dialog>,
    document.body,
  );
}

export default function SessionActions() {
  const session = useSession();
  const signedIn = ['admin', 'user'].includes(session.status);
  return <Controls key={signedIn ? 'signed-in' : 'guest'} session={session} signedIn={signedIn} />;
}

function Controls({ session, signedIn }) {
  const [open, setOpen] = useState(false);
  const busy = ['checking', 'leaving'].includes(session.status);
  const label = signedIn || session.status === 'logoutFailed' ? 'Выйти' : 'Войти';

  return (
    <div className={styles.actions}>
      {session.status === 'admin' && (
        <Link to="/admin" className={styles.panel} aria-label="Админ-панель">
          <svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.6" fill="none" aria-hidden="true">
            <rect x="3" y="3" width="7" height="7" rx="1" />
            <rect x="14" y="3" width="7" height="7" rx="1" />
            <rect x="3" y="14" width="7" height="7" rx="1" />
            <rect x="14" y="14" width="7" height="7" rx="1" />
          </svg>
          <span>Админ-панель</span>
        </Link>
      )}
      <Button variant="unstyled" className={styles.trigger} disabled={busy}
        aria-label={label} aria-haspopup={signedIn ? undefined : 'dialog'}
        onClick={() => signedIn ? session.logout() : setOpen(true)}>
        <svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.65"
          strokeLinecap="round" strokeLinejoin="round" fill="none" aria-hidden="true">
          {signedIn ? <path d="M10 4H4v16h6M10 12h11m-5-5 5 5-5 5" /> : (
            <>
              <circle cx="12" cy="7.5" r="4" />
              <path d="M4.5 21a7.5 7.5 0 0 1 15 0" />
            </>
          )}
        </svg>
        <span>{label}</span>
      </Button>
      {session.status === 'logoutFailed' && !open &&
        <span className={styles.error} role="alert">Выход не подтверждён</span>}
      {open && !signedIn && !busy &&
        <LoginDialog session={session} dismiss={() => setOpen(false)} />}
    </div>
  );
}
