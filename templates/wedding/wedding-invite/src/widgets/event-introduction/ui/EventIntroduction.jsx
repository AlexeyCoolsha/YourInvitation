import { css } from '@invite/shared/styles/classes.js';
import { Block } from '@invite/shared/ui/Block';
export default function EventIntroduction({ id, data, children }) {
  return (
    <section id={id} className={css('section introduction')}>
      <Block title={data.title} text={data.text} />
      {children}
    </section>
  );
}
