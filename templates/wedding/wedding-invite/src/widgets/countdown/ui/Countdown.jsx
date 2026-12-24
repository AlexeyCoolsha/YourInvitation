import { css } from '@invite/shared/styles/classes.js';
import { Fragment } from 'react';
import { useEventCountdown } from '@invite/entities/event';
import { Block } from '@invite/shared/ui/Block';

const plural = new Intl.PluralRules('ru');
const forms = {
  days: ['день', 'дня', 'дней'],
  hours: ['час', 'часа', 'часов'],
  minutes: ['минута', 'минуты', 'минут'],
  seconds: ['секунда', 'секунды', 'секунд'],
};
function CountdownUnit({ unit, value, label }) {
  const [one, few, many] = forms[unit];
  const text = label && label !== many ? label : { one, few }[plural.select(value)] || many;
  return (
    <div className={css('countdown__unit')}>
      <div className={css('countdown__value', 'countdown__value--' + unit)}>
        {String(value).padStart(unit === 'days' ? 1 : 2, '0')}
      </div>
      <div className={css('countdown__unit-label')} data-label={unit}>
        {text}
      </div>
    </div>
  );
}
export default function Countdown({ id, data, event }) {
  const values = useEventCountdown(event.startsAt);
  return (
    <section id={id} className={css('section countdown-section')}>
      <Block title={data.title} />
      <div className={css('countdown', !Object.values(values).some(Boolean) && 'countdown--finished')}>
        <div className={css('countdown__label')}>{data.label}</div>
        <div className={css('countdown__timer')} role="timer">
          {Object.entries(values).map(([unit, value], i) => (
            <Fragment key={unit}>
              {i > 0 && <div className={css('countdown__separator')}>:</div>}
              <CountdownUnit unit={unit} value={value} label={data.labels?.[unit]} />
            </Fragment>
          ))}
        </div>
      </div>
    </section>
  );
}
