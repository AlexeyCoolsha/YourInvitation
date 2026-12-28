import { useState } from 'react';
import { Link, Navigate, NavLink, Routes, Route } from 'react-router';
import ThemeToggle from '@/features/theme-toggle';
import Button from '@su/Button';
import { useDocumentTitle } from '@s/lib/useDocumentTitle';
import { useSession } from './useSession';
import Audit from './Audit';
import Releases from './Releases';
import Invitations from './Invitations';
import styles from './Admin.module.css';

function Login({ login }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError('');
    try {
      await login({ login: data.get('login').trim(), password: data.get('password') });
    } catch (failure) {
      setError(([400, 401].includes(failure.status) && 'Проверьте логин и пароль.') ||
        (failure.status === 429 && 'Слишком много попыток. Попробуйте позже.') ||
        'Не удалось войти. Проверьте подключение и повторите попытку.');
      form.elements.password.value = '';
      form.elements.password.focus();
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className={styles.stack} onSubmit={submit}>
      <h1>Вход в панель</h1>
      <label>Логин<input name="login" autoComplete="username" required maxLength={64} /></label>
      <label>Пароль<input name="password" type="password" autoComplete="current-password" required maxLength={256} /></label>
      {error && <p role="alert">{error}</p>}
      <Button type="submit" disabled={busy}>{busy ? 'Входим…' : 'Войти'}</Button>
    </form>
  );
}

function Gate({ session }) {
  switch (session.status) {
    case 'login': return <Login login={session.login} />;
    case 'denied': return <><h1>Доступ закрыт</h1><p>Для работы в панели войдите с учётной записью администратора.</p></>;
    case 'offline': return <><p role="alert">Не удалось проверить сессию.</p><Button onClick={session.retry}>Повторить</Button></>;
    case 'logoutFailed': return <><p role="alert">Сервер не подтвердил выход.</p><Button onClick={session.logout}>Повторить выход</Button></>;
    default: return <p role="status">{session.status === 'leaving' ? 'Выходим…' : 'Проверяем сессию…'}</p>;
  }
}

export default function AdminPage() {
  const session = useSession();
  useDocumentTitle('Панель администратора · Твоё приглашение');
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <Link to="/" className={styles.brand}>Твоё приглашение</Link>
        <ThemeToggle />
        {['admin', 'denied'].includes(session.status) &&
          <Button variant="header-link" onClick={session.logout}>Выйти</Button>}
      </header>
      {session.status === 'admin'
        ? <main className={styles.workspace}>
            <nav aria-label="Разделы панели">
              <NavLink to="/admin/invitations">Приглашения</NavLink>
              <NavLink to="/admin/templates">Шаблоны</NavLink>
              <NavLink to="/admin/audit">Журнал</NavLink>
            </nav>
            <Routes>
              <Route path="invitations" element={<Invitations api={session.api} />} />
              <Route path="templates" element={<Releases api={session.api} />} />
              <Route path="audit" element={<Audit api={session.api} />} />
              <Route path="*" element={<Navigate to="/admin/invitations" replace />} />
            </Routes>
          </main>
        : <main className={styles.gate}><section className={styles.stack}>
            <p className={styles.eyebrow}>Администрирование</p>
            <Gate session={session} />
          </section></main>}
    </div>
  );
}
