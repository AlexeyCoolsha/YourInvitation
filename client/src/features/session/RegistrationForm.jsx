import { useLayoutEffect, useRef, useState } from 'react';
import Button from '@su/Button';
import PasswordField from './PasswordField';
import styles from './Session.module.css';

const messages = {
  account_exists: 'Ник или почта уже заняты. Проверьте данные или войдите в аккаунт.',
  invalid_credentials_format: 'Для ника используйте от 3 до 64 латинских букв, цифры, точку, дефис или подчёркивание.',
  invalid_email: 'Проверьте адрес электронной почты.',
  invalid_password: 'Задайте пароль длиной от 15 до 256 символов.',
  invalid_name: 'Введите имя и фамилию.',
  invalid_birth_date: 'Проверьте дату рождения.',
  consent_required: 'Для создания аккаунта нужно согласие на обработку данных.',
  try_later: 'Слишком много попыток. Попробуйте позже.',
};

export default function RegistrationForm({ register, showLogin }) {
  const ref = useRef(null);
  const [details, setDetails] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useLayoutEffect(() => {
    ref.current.elements[details ? 'firstName' : 'login'].focus({ preventScroll: true });
    ref.current.closest('dialog').scrollTop = 0;
  }, [details]);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    setError('');
    if (!details) {
      if (!values.password.trim() || Array.from(values.password).length < 15) {
        setError(messages.invalid_password);
        form.elements.password.focus();
      } else if (values.password !== values.repeat) {
        setError('Пароли не совпадают.');
        form.elements.repeat.focus();
      } else setDetails(true);
      return;
    }
    setBusy(true);
    try {
      await register({
        login: values.login.trim(), email: values.email.trim(), password: values.password,
        firstName: values.firstName.trim(), lastName: values.lastName.trim(),
        birthDate: values.birthDate, consent: values.consent === 'on',
      });
    } catch (failure) {
      if (['account_exists', 'invalid_credentials_format', 'invalid_password', 'invalid_email'].includes(failure.message)) {
        setDetails(false);
      }
      setError(messages[failure.message] || 'Не удалось создать аккаунт. Попробуйте ещё раз.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={styles.form} ref={ref} onSubmit={submit} aria-busy={busy}>
      <div>
        <p className={styles.step}>Шаг {details ? 2 : 1} из 2</p>
        <h2 id="login-heading">{details ? 'О вас' : 'Регистрация'}</h2>
      </div>
      <fieldset hidden={details} className={styles.group}>
        <label>Ник<input name="login" required autoComplete="username" autoCapitalize="none"
          minLength={3} maxLength={64} pattern="[a-zA-Z0-9._\-]{3,64}" aria-describedby="nick-note" /></label>
        <small id="nick-note">От 3 символов. Латинские буквы, цифры, точка, дефис или подчёркивание.</small>
        <label>Электронная почта<input name="email" type="email" required autoComplete="email" maxLength={254} /></label>
        <PasswordField creating />
        <small>Не менее 15 символов</small>
        <PasswordField name="repeat" label="Повторите пароль" creating />
      </fieldset>
      <fieldset hidden={!details} disabled={!details} className={styles.group}>
        <label>Имя<input name="firstName" required autoComplete="given-name" maxLength={80} /></label>
        <label>Фамилия<input name="lastName" required autoComplete="family-name" maxLength={80} /></label>
        <label>Дата рождения<input type="date" name="birthDate" autoComplete="bday" required
          max={new Date().toISOString().slice(0, 10)} /></label>
        <label className={styles.consent}>
          <input type="checkbox" name="consent" required />
          <span>Соглашаюсь на обработку указанных данных для создания и обслуживания аккаунта.</span>
        </label>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <Button type="submit" disabled={busy}>{busy ? 'Создаём аккаунт…' : details ? 'Создать аккаунт' : 'Продолжить'}</Button>
      <button type="button" className={styles.switch} disabled={busy}
        onClick={() => { setError(''); if (details) setDetails(false); else showLogin(); }}>
        {details ? 'Назад' : 'Уже есть аккаунт? Войти'}
      </button>
    </form>
  );
}
