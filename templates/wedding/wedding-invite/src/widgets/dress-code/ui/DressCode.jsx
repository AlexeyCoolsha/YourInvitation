import { css } from '@invite/shared/styles/classes.js';
import { Block } from '@invite/shared/ui/Block';
function ColorPalette({ colors = [] }) {
  return (
    <div className={css('dress-code__palette')}>
      {colors.map(({ value, label }) => (
        <div
          key={value + label}
          className={css('dress-code__color')}
          role="img"
          aria-label={label || value}
          style={{ background: value }}
        />
      ))}
    </div>
  );
}
export default function DressCode({ id, data }) {
  return (
    <section id={id} className={css('section dress-code')}>
      <Block title={data.title} text={data.text} />
      <ColorPalette colors={data.colors} />
    </section>
  );
}
