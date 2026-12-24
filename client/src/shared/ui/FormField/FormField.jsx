import styles from './FormField.module.css';

export default function FormField({
  id, name, label, value, onValueChange, error, hint, mask, className,
  as: Input = 'input', children, ...attributes
}) {
  function maskedChange(event) {
    const input = event.currentTarget;
    const raw = input.value;
    const caret = input.selectionStart ?? raw.length;
    const next = mask(raw);
    onValueChange(next);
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
  function maskedDelete(event) {
    if (event.ctrlKey || event.altKey || event.metaKey || !['Backspace', 'Delete'].includes(event.key)) return;
    const input = event.currentTarget;
    const { selectionStart: start, selectionEnd: end, value } = input;
    if (start !== end) return;
    let index = event.key === 'Backspace' ? start - 1 : start;
    const step = event.key === 'Backspace' ? -1 : 1;
    while (index >= 0 && index < value.length && !/\d/.test(value[index])) index += step;
    if (index < 0 || index >= value.length) return;
    event.preventDefault();
    const next = mask(value.slice(0, index) + value.slice(index + 1));
    onValueChange(next);
    requestAnimationFrame(() => input.setSelectionRange(Math.min(index, next.length), Math.min(index, next.length)));
  }

  const describedBy = [error && id + '-error', hint && id + '-hint'].filter(Boolean).join(' ');
  return (
    <div className={[styles.field, className].filter(Boolean).join(' ')}>
      <label htmlFor={id}>{label}</label>
      <Input
        {...attributes}
        id={id}
        name={name}
        value={value}
        onChange={mask ? maskedChange : event => onValueChange(event.target.value)}
        onKeyDown={mask ? maskedDelete : undefined}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy || undefined}
      >{children}</Input>
      {hint && <span id={id + '-hint'} className={styles.hint}>{hint}</span>}
      {error && <span id={id + '-error'} className={styles.error}>{error}</span>}
    </div>
  );
}
