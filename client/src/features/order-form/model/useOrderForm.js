import { useEffect, useRef, useState } from 'react';
import { createOrder, OrderError, submissionAvailable } from '../api/createOrder';
import { createConsentGrant } from './submission';
import { initialValues, validateField, validateForm } from './validation';

export function useOrderForm() {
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
  const pendingBlur = useRef(null);
  useEffect(() => () => {
    controller.current?.abort();
    pendingBlur.current?.abort();
  }, []);

  function change(field, value) {
    if (field === 'consent') consentGrant.current = value ? createConsentGrant() : null;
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

  // A new validation message must not move the pressed control before pointerup.
  function blur(field, relatedTarget) {
    if (relatedTarget?.matches(':active')) {
      pendingBlur.current?.abort();
      const events = new AbortController();
      pendingBlur.current = events;
      const finish = () => {
        events.abort();
        pendingBlur.current = null;
        blur(field);
      };
      for (const type of ['pointerup', 'pointercancel', 'blur']) {
        window.addEventListener(type, finish, { signal: events.signal });
      }
      return;
    }
    setTouched(previous => ({ ...previous, [field]: true }));
    setErrors(previous => ({ ...previous, [field]: validateField(field, values) }));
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

  return { values, errors, message, status, formRef, change, blur, submit, submissionAvailable };
}
