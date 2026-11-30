import { legalDocumentsReady } from '@/entities/legal-document/model/documents';
import { buildOrderRequest, isOrderReceipt } from '../model/submission';

// Only explicitly configured, same-origin paths are permitted. No PII in URLs.
function localPath(value) {
  if (typeof value !== 'string' || !/^\/(?!\/)[^?#\\\s]*$/.test(value) || value === '/') return '';
  return value;
}

export const contactApiPath = localPath(import.meta.env.VITE_CONTACT_API_PATH);
export const submissionAvailable = Boolean(contactApiPath && legalDocumentsReady);

export class OrderError extends Error {
  constructor(message) { super(message); this.name = 'OrderError'; }
}

export async function createOrder(values, { signal, consentGrant, clientRequestId } = {}) {
  let payload;
  try { payload = buildOrderRequest(values, { consentGrant, clientRequestId }); }
  catch { throw new OrderError('Проверьте заполнение полей и подтвердите согласие на обработку персональных данных.'); }
  if (!submissionAvailable) throw new OrderError('Отправка заявок пока не подключена. Пожалуйста, попробуйте позже.');
  if (import.meta.env.PROD && location.protocol !== 'https:') throw new OrderError('Для безопасной отправки откройте сайт по HTTPS.');
  let response;
  try {
    response = await fetch(contactApiPath, {
      method: 'POST', credentials: 'omit', redirect: 'error', cache: 'no-store', signal,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new OrderError('Не удалось отправить заявку. Проверьте соединение и попробуйте ещё раз.');
  }
  if (response.status === 429) throw new OrderError('Слишком много попыток. Пожалуйста, попробуйте позже.');
  if (!response.ok) throw new OrderError('Не удалось отправить заявку. Данные сохранены в форме — попробуйте позже.');
  // An HTML fallback from a static host or a generic 200 is not confirmation.
  let result;
  try { result = await response.json(); } catch { /* Only the documented acknowledgement is accepted. */ }
  if (!isOrderReceipt(result, clientRequestId)) throw new OrderError('Сервер не подтвердил получение заявки и согласия. Пожалуйста, попробуйте позже.');
  return result;
}
