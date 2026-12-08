import { useId } from 'react';
import styles from './AttendanceField.module.css';

export default function AttendanceField({ field, value, error, change, disabled }) {
  const uid = useId();
  const errorId = `${uid}-error`;
  const describedBy = error ? errorId : undefined;
  const choices = field.type === 'radio' || field.type === 'checkbox';
  const checkbox = field.type !== 'radio';
  function toggle(option, checked) {
    const selected = Array.isArray(value) ? value : [];
    change(field.id, checked ? [...selected, option] : selected.filter(item => item !== option));
  }
  return <fieldset className={styles.root} disabled={disabled}>
    <legend className={styles.label}>{field.label}{field.required && <span aria-hidden="true"> *</span>}</legend>
    {choices ? <div className={styles.options}>{(field.options || []).map(option => <label key={option.value} className={styles.option}>
      <input type={checkbox ? 'checkbox' : 'radio'} name={`${uid}-${field.id}`} value={option.value} checked={checkbox ? (Array.isArray(value) && value.includes(option.value)) : value === option.value} onChange={event => checkbox ? toggle(option.value, event.target.checked) : change(field.id, event.target.value)} aria-invalid={Boolean(error)} aria-describedby={describedBy} />
      <span>{option.label}</span>
    </label>)}</div> : <input id={uid} aria-label={field.label} className={styles.input} name={`${uid}-${field.id}`} type="text" autoComplete={field.id === 'name' ? 'name' : undefined} value={value || ''} placeholder={field.placeholder} onChange={event => change(field.id, event.target.value)} aria-required={field.required} aria-invalid={Boolean(error)} aria-describedby={describedBy} />}
    {error && <span id={errorId} className={styles.error}>{error}</span>}
  </fieldset>;
}
