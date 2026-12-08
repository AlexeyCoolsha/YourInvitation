/** Only allow configured fields and choices across the future delivery boundary. */
export function validateAttendance(fields, values) {
  const errors = {};
  const data = {};
  for (const field of fields) {
    const source = values[field.id];
    const choices = new Set((field.options ?? []).map((option) => option.value));
    if (field.type === 'checkbox') {
      data[field.id] = Array.isArray(source) ? [...new Set(source.filter((value) => choices.has(value)))] : [];
    } else if (field.type === 'radio') {
      data[field.id] = choices.has(source) ? source : '';
    } else {
      data[field.id] = typeof source === 'string' ? source.trim() : '';
    }
    const value = data[field.id];
    if (field.required && !value.length) errors[field.id] = 'Пожалуйста, заполните это поле.';
    if (field.type === 'text' && value.length > (field.maxLength ?? 500)) errors[field.id] = 'Пожалуйста, сократите ответ.';
    if (field.type === 'text' && value && value.length < (field.minLength ?? 1)) errors[field.id] = 'Пожалуйста, проверьте ответ.';
  }
  return { data, errors, isValid: Object.keys(errors).length === 0 };
}

/** Deliberately consumes no personal data, performs no I/O and never reports delivery. */
export const previewAttendanceAdapter = Object.freeze({
  mode: 'preview',
  submit: async () => ({ status: 'demo' }),
});
