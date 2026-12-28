import { useState } from 'react';
import Button from '@su/Button';
import styles from './Session.module.css';

export default function LoginForm({ login, children }) {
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
      if (form.isConnected) form.elements.password.focus();
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className={styles.form} onSubmit={submit} aria-busy={busy}>
      {children}
      <label>Логин<input name="login" autoComplete="username" required maxLength={64} /></label>
      <label>Пароль<input name="password" type="password" autoComplete="current-password" required maxLength={256} /></label>
      {error && <p role="alert">{error}</p>}
      <Button type="submit" disabled={busy}>{busy ? 'Входим…' : 'Войти'}</Button>
    </form>
  );
}
