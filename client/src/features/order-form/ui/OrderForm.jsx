import Checkbox from '@su/Checkbox';
import FormField from '@su/FormField';
import { Link } from 'react-router';
import { legalDocumentHref, legalDocumentsReady } from '@/entities/legal-document';
import { useOrderForm } from '../model/useOrderForm';
import Button from '@su/Button';
import Paragraph from '@su/Paragraph';
import { LIMITS, formatDate, formatPhone } from '../model/validation';
import styles from './OrderForm.module.css';

function OrderForm() {
  const { values, errors, message, status, formRef, change, blur, submit, submissionAvailable } = useOrderForm();

  function field(name, label, { multiline, ...attributes } = {}) {
    return (
      <FormField
        id={'order-' + name}
        name={name}
        label={label}
        as={multiline ? 'textarea' : 'input'}
        className={multiline ? styles.wide : name === 'date' ? styles.date : undefined}
        value={values[name]}
        error={errors[name]}
        maxLength={LIMITS[name]}
        onValueChange={value => change(name, value)}
        onBlur={event => blur(name, event.relatedTarget)}
        {...attributes}
      />
    );
  }

  const loading = status === 'submitting';
  return (
    <form ref={formRef} className={styles.root} onSubmit={submit} noValidate aria-busy={loading}>
      <fieldset className={styles.fields} disabled={loading || status === 'success'}>
        <legend className={styles.srOnly}>Данные для заявки</legend>
        {field('name', 'Ваше имя', { required: true, autoComplete: 'name', placeholder: 'Имя' })}
        {field('phone', 'Телефон', { type: 'tel', inputMode: 'tel', required: true, autoComplete: 'tel', placeholder: '+7 (999) 123-45-67', mask: formatPhone })}
        <FormField as="select" id="order-method" name="method" label="Предпочтительный способ связи"
          required value={values.method} error={errors.method}
          onValueChange={value => change('method', value)} onBlur={event => blur('method', event.relatedTarget)}>
          <option value="telegram">Telegram</option><option value="vk">ВКонтакте</option>
        </FormField>
        {field('contact', 'Контакт для связи', { required: true, autoComplete: 'off', autoCapitalize: 'none', spellCheck: false, placeholder: values.method === 'vk' ? 'Username или ссылка ВКонтакте' : '@username или ссылка на профиль' })}
        {field('eventType', 'Тип события', { required: true, placeholder: 'Свадьба, день рождения, другое' })}
        {field('template', 'Название выбранного шаблона', { placeholder: 'Если уже выбрали' })}
        {field('date', 'Дата события', { inputMode: 'numeric', placeholder: 'ДД.ММ.ГГГГ', mask: formatDate })}
        {field('details', 'Дополнительная информация', { multiline: true, rows: 4, placeholder: 'Расскажите о вашем событии и пожеланиях' })}
        <div className={styles.consent}>
          <div className={styles.consentLabel}>
            <Checkbox id="order-consent" name="consent" checked={values.consent} required
              onChange={event => change('consent', event.target.checked)} onBlur={() => blur('consent')}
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
