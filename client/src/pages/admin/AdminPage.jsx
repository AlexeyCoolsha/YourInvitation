import { LoginForm } from '@/features/session';
import { Link, Navigate, NavLink, Routes, Route } from 'react-router';
import ThemeToggle from '@/features/theme-toggle';
import Button from '@su/Button';
import { useDocumentTitle } from '@s/lib/useDocumentTitle';
import { useAdminSession } from './useSession';
import Users from './Users';
import Audit from './Audit';
import Releases from './Releases';
import Invitations from './Invitations';
import styles from './Admin.module.css';

function Gate({ session }) {
  switch (session.status) {
    case 'login': return <LoginForm login={session.login}><h1>Вход в панель</h1></LoginForm>;
    case 'user': return <><h1>Доступ закрыт</h1><p>Для работы в панели войдите с учётной записью администратора.</p></>;
    case 'offline': return <><p role="alert">Не удалось проверить сессию.</p><Button onClick={session.retry}>Повторить</Button></>;
    case 'logoutFailed': return <><p role="alert">Сервер не подтвердил выход.</p><Button onClick={session.logout}>Повторить выход</Button></>;
    default: return <p role="status">{session.status === 'leaving' ? 'Выходим…' : 'Проверяем сессию…'}</p>;
  }
}

export default function AdminPage() {
  const session = useAdminSession();
  useDocumentTitle('Панель администратора · Твоё приглашение');
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <Link to="/" className={styles.brand}>Твоё приглашение</Link>
        <ThemeToggle />
        {['admin', 'user'].includes(session.status) &&
          <><span className={styles.nickname}>{session.nickname}</span>
            <Button variant="header-link" onClick={session.logout}>Выйти</Button></>}
      </header>
      {session.status === 'admin'
        ? <main className={styles.workspace}>
            <nav aria-label="Разделы панели">
              <NavLink to="/admin/invitations">Приглашения</NavLink>
              <NavLink to="/admin/templates">Шаблоны</NavLink>
              <NavLink to="/admin/users">Пользователи</NavLink>
              <NavLink to="/admin/audit">Журнал</NavLink>
            </nav>
            <Routes>
              <Route path="invitations" element={<Invitations api={session.api} />} />
              <Route path="templates" element={<Releases api={session.api} />} />
              <Route path="users" element={<Users api={session.api} />} />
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
