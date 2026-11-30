import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { legalDocumentHref, legalDocumentsReady } from '@/entities/legal-document/model/documents';
import { createConsentGrant } from '../model/submission';
import Button from '@su/Button/Button';
import Paragraph from '@su/Paragraph/Paragraph';
import { createOrder, OrderError, submissionAvailable } from '../api/createOrder';
import { initialValues, LIMITS, formatDate, formatPhone, validateField, validateForm } from '../model/validation';
import styles from './OrderForm.module.css';

function OrderForm() {
  const [values, setValues] = useState({ ...initialValues });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState('');
  const formRef = useRef(null);
  const pending = useRef(false);
  const controller = useRef(null);
  const consentGrant = useRef(null);
  const requestId = useRef(null);
  useEffect(() => () => controller.current?.abort(), []);

  function change(field, value) {
    requestId.current = null;
    const next = { ...values, [field]: value };
    setValues(next);
    if (status !== 'submitting') { setStatus('idle'); setMessage(''); }
    setErrors(previous => {
      const updated = { ...previous };
      if (touched[field] || previous[field]) updated[field] = validateField(field, next);
      if (field === 'method' && (touched.contact || previous.contact)) updated.contact = validateField('contact', next);
      return updated;
    });
  }

  function blur(field) {
    setTouched(previous => ({ ...previous, [field]: true }));
    setErrors(previous => ({ ...previous, [field]: validateField(field, values) }));
  }

  function maskedChange(event, field, formatter) {
    const input = event.currentTarget;
    const raw = input.value;
    const caret = input.selectionStart ?? raw.length;
    const next = formatter(raw);
    change(field, next);
    if (caret === raw.length) return;
    const count = raw.slice(0, caret).replace(/\D/g, '').length;
    let position = 0;
    let digits = 0;
    while (position < next.length && digits < count) {
      if (/\d/.test(next[position])) digits++;
      position++;
    }
    requestAnimationFrame(() => input.setSelectionRange(position, position));
  }

  // Remove a digit rather than re-inserting a mask separator on Backspace/Delete.
  function maskedDelete(event, field, formatter) {
    if (event.ctrlKey || event.altKey || event.metaKey || !['Backspace', 'Delete'].includes(event.key)) return;
    const input = event.currentTarget;
    const { selectionStart: start, selectionEnd: end, value } = input;
    if (start !== end) return;
    let index = event.key === 'Backspace' ? start - 1 : start;
    const step = event.key === 'Backspace' ? -1 : 1;
    while (index >= 0 && index < value.length && !/\d/.test(value[index])) index += step;
    if (index < 0 || index >= value.length) return;
    event.preventDefault();
    const next = formatter(value.slice(0, index) + value.slice(index + 1));
    change(field, next);
    requestAnimationFrame(() => input.setSelectionRange(Math.min(index, next.length), Math.min(index, next.length)));
  }

  async function submit(event) {
    event.preventDefault();
    if (pending.current) return;
    const nextErrors = validateForm(values);
    setTouched(Object.fromEntries(Object.keys(initialValues).map(field => [field, true])));
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      setStatus('invalid');
      setMessage('Пожалуйста, проверьте выделенные поля.');
      const first = Object.keys(nextErrors)[0];
      formRef.current?.elements.namedItem(first)?.focus();
      return;
    }
    if (!submissionAvailable) {
      setStatus('error');
      setMessage('Отправка заявок пока не подключена. Пожалуйста, попробуйте позже.');
      return;
    }
    pending.current = true;
    setStatus('submitting');
    setMessage('Отправляем вашу заявку…');
    controller.current = new AbortController();
    const timeout = setTimeout(() => controller.current?.abort(), 20000);
    try {
      requestId.current ??= crypto.randomUUID();
      await createOrder(values, { signal: controller.current.signal, consentGrant: consentGrant.current, clientRequestId: requestId.current });
      if (controller.current.signal.aborted) return;
      setStatus('success');
      setMessage('Спасибо! Ваша заявка получена. Мы свяжемся с вами выбранным способом.');
    } catch (error) {
      setStatus('error');
      setMessage(error instanceof OrderError ? error.message : 'Не удалось отправить заявку. Пожалуйста, попробуйте позже.');
    } finally {
      clearTimeout(timeout);
      pending.current = false;
    }
  }

  function field(name, label, options = {}) {
    const { multiline, mask, hint, ...attributes } = options;
    const Input = multiline ? 'textarea' : 'input';
    const error = errors[name];
    return (
      <div className={[styles.field, multiline && styles.wide].filter(Boolean).join(' ')}>
        <label htmlFor={`order-${name}`}>{label}</label>
        <Input {...attributes} id={`order-${name}`} name={name} value={values[name]}
          maxLength={LIMITS[name]} onChange={event => mask ? maskedChange(event, name, mask) : change(name, event.target.value)}
          onKeyDown={mask ? event => maskedDelete(event, name, mask) : undefined}
          onBlur={() => blur(name)} aria-invalid={Boolean(error)}
          aria-describedby={[error && `order-${name}-error`, hint && `order-${name}-hint`].filter(Boolean).join(' ') || undefined} />
        {hint && <span id={`order-${name}-hint`} className={styles.hint}>{hint}</span>}
        {error && <span id={`order-${name}-error`} className={styles.error}>{error}</span>}
      </div>
    );
  }

  const loading = status === 'submitting';
  return (
    <form ref={formRef} className={styles.root} onSubmit={submit} noValidate aria-busy={loading}>
      <fieldset className={styles.fields} disabled={loading || status === 'success'}>
        <legend className={styles.srOnly}>Данные для заявки</legend>
        {field('name', 'Ваше имя', { required: true, autoComplete: 'name', placeholder: 'Имя' })}
        {field('phone', 'Телефон', { type: 'tel', inputMode: 'tel', required: true, autoComplete: 'tel', placeholder: '+7 (999) 123-45-67', mask: formatPhone })}
        <div className={styles.field}>
          <label htmlFor="order-method">Предпочтительный способ связи</label>
          <select id="order-method" name="method" value={values.method} required onChange={event => change('method', event.target.value)} onBlur={() => blur('method')} aria-invalid={Boolean(errors.method)} aria-describedby={errors.method ? 'order-method-error' : undefined}>
            <option value="telegram">Telegram</option><option value="vk">ВКонтакте</option>
          </select>
          {errors.method && <span className={styles.error} id="order-method-error">{errors.method}</span>}
        </div>
        {field('contact', 'Контакт для связи', { required: true, autoComplete: 'off', autoCapitalize: 'none', spellCheck: false, placeholder: values.method === 'vk' ? 'Username или ссылка ВКонтакте' : '@username или ссылка на профиль' })}
        {field('eventType', 'Тип события', { required: true, placeholder: 'Свадьба, день рождения, другое' })}
        {field('template', 'Название выбранного шаблона', { placeholder: 'Если уже выбрали' })}
        {field('date', 'Дата события', { inputMode: 'numeric', placeholder: 'ДД.ММ.ГГГГ', mask: formatDate })}
        {field('details', 'Дополнительная информация', { multiline: true, rows: 4, placeholder: 'Расскажите о вашем событии и пожеланиях' })}
        <div className={styles.consent}>
          <div className={styles.consentLabel}>
            <input id="order-consent" name="consent" type="checkbox" checked={values.consent} required
              onChange={event => {
                consentGrant.current = event.target.checked ? createConsentGrant() : null;
                change('consent', event.target.checked);
              }} onBlur={() => blur('consent')}
              aria-labelledby="order-consent-label" aria-invalid={Boolean(errors.consent)}
              aria-describedby={[errors.consent && 'order-consent-error', !submissionAvailable && 'order-unavailable'].filter(Boolean).join(' ') || undefined} />
            <span id="order-consent-label"><label htmlFor="order-consent">Я даю</label>{' '}
              <Link to={legalDocumentHref('consent')} target="_blank" rel="noopener noreferrer">согласие на обработку персональных данных</Link>
            </span>
          </div>
          {errors.consent && <span className={styles.error} id="order-consent-error">{errors.consent}</span>}
          <Paragraph className={styles.legalLink}><Link to={legalDocumentHref('privacy')} target="_blank" rel="noopener noreferrer">Политика обработки персональных данных</Link></Paragraph>
          {!submissionAvailable && <Paragraph id="order-unavailable" className={styles.notice}>Приём заявок пока недоступен: {legalDocumentsReady ? 'серверная отправка ещё не подключена.' : 'юридические документы требуют заполнения и утверждения оператором; серверный приём заявок не реализован.'}</Paragraph>}
        </div>
        <Button type="submit" className={styles.submit} disabled={!submissionAvailable || status === 'success'}>{loading ? 'Отправляем…' : status === 'success' ? 'Заявка отправлена' : 'Отправить заявку'}</Button>
      </fieldset>
      <Paragraph className={styles.status} role={status === 'error' || status === 'invalid' ? 'alert' : 'status'} aria-live={status === 'error' || status === 'invalid' ? 'assertive' : 'polite'}>{message}</Paragraph>
    </form>
  );
}

export default OrderForm;
