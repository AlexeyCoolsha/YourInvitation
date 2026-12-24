import { css } from '@invite/shared/styles/classes.js';
import { useId } from 'react';
import { TextInput, Choice } from '@invite/shared/ui/Fields';

export function AttendanceField({ field, name }) {
  const { type, label, options, required, placeholder } = field;
  const id = useId();
  return (
    <div className={css('rsvp-form__group')}>
      <label
        className={css('rsvp-form__label')}
        id={id}
        htmlFor={type === 'text' ? id + '-input' : undefined}
      >
        {label}
      </label>
      {type === 'text' ? (
        <TextInput
          id={id + '-input'}
          className={css('rsvp-form__input')}
          name={name}
          placeholder={placeholder}
          required={required}
        />
      ) : (
        <div role="group" aria-labelledby={id} className={css('rsvp-form__' + type + '-group')}>
          {options.map((option, i) => (
            <Choice
              key={option}
              type={type}
              name={name}
              label={option}
              value={name === 'attendance' ? (['yes', 'no'][i] ?? option) : option}
              required={type === 'radio' && required}
              className={css('rsvp-form__' + type + '-item')}
              inputClassName={css('rsvp-form__' + type + '-input')}
              labelClassName={css('rsvp-form__' + type + '-label')}
            />
          ))}
        </div>
      )}
    </div>
  );
}
