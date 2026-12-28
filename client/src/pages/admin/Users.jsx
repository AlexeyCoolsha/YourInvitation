import { useState } from 'react';
import Button from '@su/Button';
import { useResource } from './api';
import LoadState from './LoadState';
import styles from './Admin.module.css';

const operations = {
  promote: ['Назначить администратором', 'Пользователь получит доступ к приглашениям, шаблонам, списку пользователей и журналу.'],
  demote: ['Снять права администратора', 'У пользователя останется доступ к собственным приглашениям.'],
  revoke: ['Завершить сеансы', 'Пользователь сможет снова войти с текущим паролем.'],
};

function AccountActions({ api, user, onSuccess }) {
  const [operation, setOperation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const roleAction = user.role === 'ADMIN' ? 'demote' : 'promote';

  async function apply() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await api('admin/users/' + encodeURIComponent(user.id) + '/' + operation, { body: {} });
      onSuccess(user.login + ' · ' + (operation === 'revoke' ? 'Сеансы завершены' : 'Роль изменена'));
    } catch (failure) {
      setError(failure.status === 409 ? 'Данные изменились. Обновите список.' : 'Не удалось выполнить действие. Обновите список.');
    } finally {
      setBusy(false);
    }
  }

  if (!operation) return (
    <div className={styles.management}>
      {[roleAction, 'revoke'].map(action => (
        <Button key={action} variant="header-link" onClick={() => setOperation(action)}>{operations[action][0]}</Button>
      ))}
    </div>
  );
  return (
    <div className={styles.confirm}>
      <strong>{operations[operation][0]} · {user.login}?</strong>
      <p>{operations[operation][1]} Все действующие сеансы будут завершены.</p>
      {error && <p role="alert">{error}</p>}
      <div className={styles.actions}>
        <Button disabled={busy} variant="header-link" onClick={() => { setOperation(''); setError(''); }}>Отмена</Button>
        <Button disabled={busy} onClick={apply}>Подтвердить</Button>
      </div>
    </div>
  );
}

export default function Users({ api }) {
  const resource = useResource(api, 'admin/users');
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState('');
  const search = query.trim().toLowerCase();
  const users = resource.data?.users.filter(user =>
    [user.login, user.firstName, user.lastName, user.email].join(' ').toLowerCase().includes(search));
  function refresh(notice) {
    setMessage(notice);
    resource.reload();
  }
  return (
    <>
      <div className={styles.actions}>
        <h1>Пользователи</h1>
        <Button variant="header-link" onClick={() => refresh('')}>Обновить список</Button>
      </div>
      <label>Поиск по пользователям
        <input type="search" value={query} onChange={event => setQuery(event.target.value)}
          placeholder={resource.data?.canManage ? 'Ник, имя, фамилия или почта' : 'Ник, имя или фамилия'} />
      </label>
      {message && <p role="status">{message}</p>}
      {!resource.data ? <LoadState resource={resource} /> : !users.length ? <p>Пользователи не найдены.</p> :
        <ul className={styles.list}>{users.map(user => (
          <li key={user.id}>
            <div className={styles.actions}>
              <strong>{user.login}</strong>
              <span className={styles.badge}>{user.permanent ? 'Постоянный администратор'
                : user.role === 'ADMIN' ? 'Администратор' : 'Пользователь'}</span>
            </div>
            {user.firstName && <p>{user.firstName} {user.lastName}</p>}
            {user.email && <p>{user.email}</p>}
            {resource.data.canManage && !user.permanent &&
              <AccountActions user={user} api={api} onSuccess={refresh} />}
          </li>
        ))}</ul>}
    </>
  );
}
