import { useRef, useState } from 'react';
import { Link } from 'react-router';
import Button from '@su/Button';
import { useResource } from './api';
import LoadState from './LoadState';
import styles from './Admin.module.css';

function CreateDraft({ api, owners, templates, onCreated, refresh }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  async function submit(event) {
    event.preventDefault();
    if (pending.current) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const title = values.get('title').trim();
    if (!title) return setError('Введите название приглашения.');
    const template = templates.find(item => item.id === values.get('template'));
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      await api('invitations', { body: {
        title, ownerId: values.get('owner'), templateId: template.id, templateVersion: template.version,
      } });
      form.reset();
      onCreated(title);
    } catch (failure) {
      setError([404, 409].includes(failure.status)
        ? 'Список владельцев или шаблонов изменился. Обновите варианты и проверьте выбор.'
        : 'Создание не подтверждено. Проверьте список перед повтором.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <form className={styles.panel} onSubmit={submit}>
      <h2>Новое приглашение</h2>
      <label>Название<input name="title" placeholder="Свадьба Анны и Ильи" required maxLength={200} /></label>
      <label>Владелец<select name="owner" defaultValue="" required>
        <option value="" disabled>Выберите владельца</option>
        {owners.map(({ id, login }) => <option key={id} value={id}>{login || id}</option>)}
      </select></label>
      <label>Шаблон и версия<select name="template" defaultValue="" required>
        <option value="" disabled>Выберите шаблон</option>
        {templates.map(({ id, name, version }) =>
          <option key={id + version} value={id}>{name} · {version} ({id})</option>)}
      </select></label>
      {!owners.length && <p>Пока нет владельцев. Добавьте учётную запись пользователя через CLI.</p>}
      {!templates.length && <p>Нет активных шаблонов. Зарегистрируйте сборку в активной категории.</p>}
      {error && <p role="alert">{error}</p>}
      <Button type="submit" disabled={busy || !owners.length || !templates.length}>
        {busy ? 'Создаём…' : 'Создать черновик'}
      </Button>
      <Button variant="header-link" disabled={busy} onClick={refresh}>Обновить варианты</Button>
    </form>
  );
}

export default function Invitations({ api }) {
  const options = useResource(api, 'admin/options', true);
  const list = useResource(api, 'invitations');
  const [created, setCreated] = useState('');
  const owners = new Map(options.data?.owners.map(owner => [owner.id, owner.login]));
  function onCreated(title) {
    setCreated(title);
    list.reload();
  }
  return (
    <>
      <h1>Приглашения</h1>
      <div className={styles.columns}>
        <section>
          {options.data
            ? <CreateDraft api={api} {...options.data} onCreated={onCreated} refresh={options.reload} />
            : <LoadState resource={options} />}
          {options.failed && options.data && <p role="alert">Не удалось обновить варианты.</p>}
          {created && <p className={styles.notice} role="status">Черновик «{created}» создан.</p>}
        </section>
        <section className={styles.stack}>
          <div className={styles.actions}>
            <h2>Все приглашения</h2>
            <Button variant="header-link" onClick={list.reload}>Обновить список</Button>
          </div>
          {!list.data ? <LoadState resource={list} /> : !list.data.invitations.length
            ? <p>Приглашений пока нет.</p>
            : <ul className={styles.list}>{list.data.invitations.map(row => (
              <li key={row.id}>
                <div className={styles.actions}>
                  <strong>{row.title}</strong>
                  <span className={styles.badge}>{row.status === 'published' ? 'Опубликовано' : 'Черновик'}</span>
                </div>
                <p>Владелец · {owners.get(row.ownerId) || row.ownerId}</p>
                <p>Шаблон · {row.templateId} · {row.templateVersion}</p>
                <div className={styles.actions}>
                  <small>ID · {row.id}</small>
                  <Link className={styles.history} to={'/admin/audit?invitationId=' + encodeURIComponent(row.id)}>
                    История приглашения
                  </Link>
                </div>
              </li>
            ))}</ul>}
        </section>
      </div>
    </>
  );
}
