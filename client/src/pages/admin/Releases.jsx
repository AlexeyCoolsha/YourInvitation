import { useState } from 'react';
import Button from '@su/Button';
import { useResource } from './api';
import LoadState from './LoadState';
import styles from './Admin.module.css';

const results = {
  ready: 'Проверка пройдена. Сборка готова к регистрации.',
  unchanged: 'Такая версия уже есть. Повторная регистрация сохранит её без изменений.',
  unknown_category: 'Категория отсутствует. Создайте её через CLI и повторите проверку.',
  version_conflict: 'Эта версия уже занята другой сборкой. Увеличьте номер версии.',
};
const errors = {
  package_changed: 'Содержимое изменилось после проверки. Проверьте сборку заново.',
  invalid_slot: 'Сборка больше недоступна. Обновите список.',
  invalid_package: 'Проверка не пройдена. Проверьте метаданные, обе сборки и контрольную сумму через CLI.',
  unknown_category: results.unknown_category,
  version_conflict: results.version_conflict,
};

function ReleaseForm({ api, slots, onRegistered }) {
  const [slot, setSlot] = useState(slots[0]);
  const [review, setReview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [done, setDone] = useState('');

  function reset() {
    setReview(null);
    setDone('');
    setFailure('');
  }
  async function run(register) {
    if (busy) return;
    setBusy(true);
    reset();
    try {
      if (register) {
        const result = await api('admin/releases/register', { body: { slot, checksum: review.checksum } });
        setReview(review);
        onRegistered();
        setDone(result.status === 'registered' ? 'Версия зарегистрирована.' : 'Версия проверена. Изменений нет.');
      } else {
        setReview(await api('admin/releases/inspect', { body: { slot } }));
      }
    } catch (error) {
      setFailure(errors[error.message] || 'Нет подтверждения от сервера. Повторите проверку сборки.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.columns}>
      <section className={styles.panel}>
        <h2>Готовая сборка</h2>
        <label>Пакет<select value={slot} disabled={busy} onChange={event => {
          reset();
          setSlot(event.target.value);
        }}>
          {slots.map(name => <option key={name}>{name}</option>)}
        </select></label>
        <Button onClick={() => run(false)} disabled={busy}>Проверить сборку</Button>
        {busy && <p role="status">Обрабатываем сборку…</p>}
        {failure && <p role="alert">{failure}</p>}
      </section>
      {review && <section className={styles.stack}>
        <h2>{review.name} · {review.version}</h2>
        <p role="status">{done || results[review.status]}</p>
        <p>{review.id} · {review.category} · Протокол {review.protocolVersion}</p>
        <p>Проверены манифест, схема и начальные данные.</p>
        <ul className={styles.list}>{review.builds.map(build => (
          <li key={build.target}>{build.target === 'preview' ? 'Предпросмотр' : 'Публикация'} ·
            {' '}файлов — {build.count} · {build.bytes.toLocaleString('ru-RU')} байт</li>
        ))}</ul>
        <p>SHA-256<br /><small>{review.checksum}</small></p>
        {!review.active && <p>Шаблон или категория неактивны. Версия не появится в публичном каталоге.</p>}
        {!done && ['ready', 'unchanged'].includes(review.status) &&
          <Button onClick={() => run(true)} disabled={busy}>Зарегистрировать</Button>}
      </section>}
    </div>
  );
}

export default function Releases({ api }) {
  const resource = useResource(api, 'admin/releases');
  const catalog = useResource(api, 'admin/templates');
  return (
    <>
      <div className={styles.actions}>
        <h1>Шаблоны</h1>
        <Button variant="header-link" onClick={() => { catalog.reload(); resource.reload(); }}>Обновить список</Button>
      </div>
      <section className={styles.stack} aria-label="Зарегистрированные шаблоны">
        <h2>Зарегистрированные шаблоны</h2>
        {!catalog.data ? <LoadState resource={catalog} /> : !catalog.data.templates.length
          ? <p>В реестре пока нет шаблонов.</p>
          : <ul className={styles.list}>{catalog.data.templates.map(template => (
            <li key={template.id}>
              <div className={styles.actions}>
                <strong>{template.name}</strong>
                <span className={styles.badge}>{!template.isActive ? 'Шаблон отключён'
                  : template.categoryActive ? 'В каталоге' : 'Категория отключена'}</span>
              </div>
              <p>{template.category} · Версия {template.version}</p>
              <small>{template.id}</small>
            </li>
          ))}</ul>}
      </section>
      <section className={styles.stack}>
        <h2>Регистрация сборок</h2>
        {!resource.data ? <LoadState resource={resource} /> : resource.data.slots.length
          ? <ReleaseForm api={api} slots={resource.data.slots} onRegistered={catalog.reload} />
          : <p>Новых сборок для регистрации нет.</p>}
      </section>
    </>
  );
}
