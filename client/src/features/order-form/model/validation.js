export const CONTACT_METHODS = ['telegram', 'vk'];
export const LIMITS = { name: 100, phone: 40, contact: 200, eventType: 120, template: 120, date: 10, details: 3000 };
export const initialValues = { name: '', phone: '', method: 'telegram', contact: '', eventType: '', template: '', date: '', details: '', consent: false };
// eslint-disable-next-line no-control-regex -- Intentionally reject control characters in submitted text.
const controls = /[\u0000-\u001f\u007f-\u009f]/u;

export function phoneDigits(value) {
  const digits = value.replace(/\D/g, '');
  if (digits.startsWith('8') && digits.length >= 11) return `7${digits.slice(1)}`;
  if (digits.length === 10 && !value.trim().startsWith('+')) return `7${digits}`;
  return digits;
}

export function formatPhone(value) {
  let digits = value.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10 && !value.trim().startsWith('+')) digits = `7${digits}`;
  else if (digits[0] === '8') digits = `7${digits.slice(1)}`;
  if (digits[0] !== '7') digits = `7${digits}`;
  if (digits.length > 11) return value;
  const local = digits.slice(1);
  let result = '+7';
  if (local.length) result += ` (${local.slice(0, 3)}`;
  if (local.length >= 3) result += ')';
  if (local.length > 3) result += ` ${local.slice(3, 6)}`;
  if (local.length > 6) result += `-${local.slice(6, 8)}`;
  if (local.length > 8) result += `-${local.slice(8, 10)}`;
  return result;
}

export function formatDate(value) {
  const digits = value.replace(/\D/g, '');
  if (digits.length > 8) return value;
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)].filter(Boolean).join('.');
}

function validProfile(value, method) {
  if (method === 'vk') {
    return /^@?[a-z][a-z\d_.]{4,31}$/i.test(value)
      || /^https:\/\/(?:www\.)?vk\.(?:com|ru)\/(?:id[1-9]\d{0,19}|[a-z][a-z\d_.]{4,31})\/?$/i.test(value);
  }
  return /^@?[a-z][a-z\d_]{4,31}$/i.test(value)
    || /^https:\/\/(?:t\.me|telegram\.me)\/[a-z][a-z\d_]{4,31}\/?$/i.test(value);
}

export function validateField(field, values, now = new Date()) {
  const value = values[field];
  if (field === 'consent') return value === true ? '' : 'Необходимо согласие на обработку персональных данных.';
  if (field === 'method') return CONTACT_METHODS.includes(value) ? '' : 'Выберите способ связи из списка.';
  if (typeof value !== 'string') return 'Некорректное значение поля.';
  if (LIMITS[field] && value.length > LIMITS[field]) return `Не более ${LIMITS[field]} символов.`;
  if (field !== 'details' && controls.test(value)) return 'Удалите недопустимые символы.';
  const text = value.trim();
  if (field === 'name') {
    if (!text) return 'Пожалуйста, укажите ваше имя.';
    if (!/^[\p{L}\p{M}][\p{L}\p{M}\p{Zs}.'’ʼ\-‐‑·]*$/u.test(text)) return 'Используйте буквы, пробелы, дефисы или апострофы.';
  }
  if (field === 'phone' && !/^7\d{10}$/.test(phoneDigits(text))) return 'Введите номер полностью: +7 (999) 123-45-67.';
  if (field === 'contact') {
    if (!text) return 'Укажите username или ссылку на профиль.';
    if (!validProfile(text, values.method)) return values.method === 'vk' ? 'Введите username (5–32 символа) или ссылку https://vk.com/username.' : 'Введите @username (5–32 символа) или ссылку https://t.me/username.';
  }
  if (field === 'eventType' && !text) return 'Укажите тип события.';
  if (field === 'date' && text) {
    if (!/^\d{2}\.\d{2}\.\d{4}$/.test(text)) return 'Введите дату в формате ДД.ММ.ГГГГ.';
    const [day, month, year] = text.split('.').map(Number);
    const date = new Date(year, month - 1, day);
    if (year < 1900 || date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return 'Такой календарной даты не существует.';
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (date < today) return 'Дата события не может быть в прошлом.';
  }
  // eslint-disable-next-line no-control-regex -- Multiline text permits newlines and tabs, not other controls.
  if (field === 'details' && /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/u.test(value)) return 'Удалите недопустимые управляющие символы.';
  return '';
}

export function validateForm(values, now) {
  return Object.fromEntries(Object.keys(initialValues).map(field => [field, validateField(field, values, now)]).filter(([, error]) => error));
}

export function toPayload(values) {
  const [day, month, year] = values.date.trim().split('.');
  return {
    name: values.name.trim(), phone: `+${phoneDigits(values.phone)}`, method: values.method,
    contact: values.contact.trim(), eventType: values.eventType.trim(),
    template: values.template.trim(), date: values.date.trim() ? `${year}-${month}-${day}` : null,
    details: values.details.trim(), consent: values.consent,
  };
}
