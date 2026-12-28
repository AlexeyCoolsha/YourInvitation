import { useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import Button from '@su/Button';
import { useResource } from './api';
import LoadState from './LoadState';
import styles from './Admin.module.css';

const actions = {
  'account.bootstrap': 'Создание администратора',
  'account.register': 'Регистрация',
  'account.promote': 'Назначение администратора',
  'account.demote': 'Снятие прав администратора',
  'account.create': 'Создание пользователя',
  'session.login': 'Вход',
  'session.logout': 'Выход',
  'session.revoke': 'Отзыв сессий',
  'invitation.create': 'Создание приглашения',
  'draft.save': 'Сохранение черновика',
  'template.register': 'Регистрация шаблона',
};
const results = {
  success: 'Успешно', denied: 'Отказ', conflict: 'Конфликт', failed: 'Ошибка', unchanged: 'Без изменений',
};
const dateFormat = new Intl.DateTimeFormat('ru-RU', {
  year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  second: '2-digit', timeZoneName: 'shortOffset',
});

function Events({ api, path, cursors, setCursors }) {
  const resource = useResource(api, path);
  if (!resource.data) return <LoadState resource={resource} />;
  const { events, nextBefore } = resource.data;
  return (
    <section className={styles.stack} aria-label="События">
      {events.length ? (
        <ol className={styles.list}>
          {events.map(event => (
            <li key={event.id}>
              <div className={styles.actions}>
                <strong>{actions[event.action] || event.action}</strong>
                <span className={styles.badge}>{results[event.result] || event.result}</span>
              </div>
              <time dateTime={new Date(event.occurredAt).toISOString()}>
                {dateFormat.format(event.occurredAt)} · № {event.id}
              </time>
              <div className={styles.details}>
                <p>Автор · {event.actorLogin || (event.actorId === 'operator' ? 'Оператор сервера'
                  : event.actorId === 'anonymous' ? 'Неизвестный пользователь' : event.actorId)}</p>
                {event.objectId && event.objectId !== event.actorId &&
                  <p>{event.objectLogin ? 'Аккаунт' : 'Объект'} · {event.objectLogin || event.objectId}</p>}
              </div>
              {(event.actorLogin || event.objectLogin) && (
                <details>
                  <summary>Идентификаторы</summary>
                  {event.actorLogin && <p>ID автора · {event.actorId}</p>}
                  {event.objectLogin && event.actorId !== event.objectId && <p>ID аккаунта · {event.objectId}</p>}
                </details>
              )}
            </li>
          ))}
        </ol>
      ) : <p role="status">Событий пока нет.</p>}
      <div className={styles.actions}>
        <Button disabled={!cursors.length} onClick={() => setCursors(cursors.slice(0, -1))}>Назад</Button>
        <span role="status">Страница {cursors.length + 1}</span>
        <Button disabled={!nextBefore} onClick={() => setCursors([...cursors, nextBefore])}>Далее</Button>
      </div>
    </section>
  );
}

function History({ api, filter, heading }) {
  const [cursors, setCursors] = useState([]);
  const query = new URLSearchParams({ limit: '10' });
  if (filter) query.set('invitationId', filter);
  if (cursors.length) query.set('before', cursors.at(-1));
  const path = 'audit?' + query;
  return <Events key={path} api={api} path={path} cursors={cursors} setCursors={next => {
    setCursors(next);
    heading.current.focus();
  }} />;
}

export default function Audit({ api }) {
  const heading = useRef(null);
  const [params, setParams] = useSearchParams();
  const filter = params.get('invitationId') || '';
  const list = useResource(api, 'invitations');
  const [revision, setRevision] = useState(0);
  const known = list.data?.invitations.some(row => row.id === filter);
  return (
    <>
      <div className={styles.actions}>
        <h1 ref={heading} tabIndex={-1}>Журнал действий</h1>
        <Button variant="header-link" onClick={() => { list.reload(); setRevision(revision + 1); }}>
          Обновить журнал
        </Button>
      </div>
      {list.data ? (
        <label>Приглашение
          <select value={filter} onChange={event => {
            const invitationId = event.target.value;
            setParams(invitationId ? { invitationId } : {});
          }}>
            <option value="">Все события</option>
            {filter && !known && <option value={filter}>{filter}</option>}
            {list.data.invitations.map(row => (
              <option key={row.id} value={row.id}>{row.title} · {row.id}</option>
            ))}
          </select>
        </label>
      ) : <LoadState resource={list} />}
      {/^[\w-]{0,64}$/.test(filter)
        ? <History key={revision + ':' + filter} api={api} filter={filter} heading={heading} />
        : <p role="alert">Некорректный идентификатор. Выберите приглашение из списка.</p>}
    </>
  );
}
