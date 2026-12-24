import { css } from '@invite/shared/styles/classes.js';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@invite/shared/ui/Button';
import { AttendanceField } from './AttendanceField';

const names = { text: 'name', radio: 'attendance', checkbox: 'drinks' };
export function AttendanceForm({ fields, submitLabel, onSubmit }) {
  const [status, setStatus] = useState('');
  const success = useRef(null);
  useEffect(() => {
    if (status === 'success') success.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [status]);
  async function submit(e) {
    e.preventDefault();
    if (status === 'pending') return;
    const form = e.currentTarget;
    const data = new FormData(form);
    const name = data.get('name')?.trim();
    if (name?.length < 2 && (name || form.elements.namedItem('name')?.required)) {
      setStatus('invalid');
      return;
    }
    if (!onSubmit) {
      setStatus('error');
      return;
    }
    setStatus('pending');
    try {
      await onSubmit({ name, attendance: data.get('attendance'), drinkPreferences: data.getAll('drinks') });
      form.reset();
      setStatus('success');
    } catch {
      setStatus('error');
    }
  }
  return (
    <div className={css('rsvp-form')}>
      <form onSubmit={submit}>
        {fields.map((field, i) => (
          <AttendanceField
            key={field.type + field.label}
            field={field}
            name={
              fields.slice(0, i).some((f) => f.type === field.type)
                ? names[field.type] + i
                : names[field.type]
            }
          />
        ))}
        <Button type="submit" className={css('rsvp-form__submit-btn')} disabled={status === 'pending'}>
          {status === 'pending' ? (
            <>
              <span className={css('rsvp-form__loading')} />
              Отправка...
            </>
          ) : (
            submitLabel
          )}
        </Button>
        {status === 'success' && (
          <div ref={success} role="status" className={css('rsvp-form__success rsvp-form__success--visible')}>
            Спасибо! Ваш ответ отправлен. 🎉
          </div>
        )}
        {(status === 'error' || status === 'invalid') && (
          <div role="alert" className={css('rsvp-form__error rsvp-form__error--visible')}>
            {status === 'invalid'
              ? 'Пожалуйста, укажите ваше имя и фамилию'
              : 'Ошибка при отправке. Пожалуйста, попробуйте позже.'}
          </div>
        )}
      </form>
    </div>
  );
}
