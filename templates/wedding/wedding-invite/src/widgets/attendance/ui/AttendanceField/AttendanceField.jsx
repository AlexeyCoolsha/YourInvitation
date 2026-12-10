import styles from './AttendanceField.module.css';

export default function AttendanceField({ field }) {
  return (
    <fieldset className={styles.root} disabled>
      <legend className={styles.label}>{field.label}{field.required && <span aria-hidden="true"> *</span>}</legend>
      {field.type === 'text' ? (
        <input aria-label={field.label} className={styles.input} type="text" placeholder={field.placeholder} disabled />
      ) : (
        <div className={styles.options}>
          {field.options.map((label) => (
            <label key={label} className={styles.option}>
              <input type={field.type} disabled />
              <span>{label}</span>
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}
