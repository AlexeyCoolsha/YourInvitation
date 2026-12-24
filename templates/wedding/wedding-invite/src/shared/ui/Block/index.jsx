import { css } from '@invite/shared/styles/classes.js';
import Heading from '../Heading';
import Paragraph from '../Paragraph';

export function Block({ title, text, upper, as = 'h2', className = css('block--align-center') }) {
  return (
    <div className={[css('block'), className].join(' ')}>
      {upper && <div className={css('block__upper')}>{upper}</div>}
      {title && (
        <Heading as={as} className={css('block__title')}>
          {title}
        </Heading>
      )}
      {text && (
        <Paragraph className={css('block__text')}>
          {text.split('\n').flatMap((line, i) => (i ? [<br key={i} />, line] : [line]))}
        </Paragraph>
      )}
    </div>
  );
}
export function Decoration({ src, className }) {
  return (
    <div className={[css('decoration'), className].join(' ')}>
      <img className={css('decoration__svg')} src={src} alt="" />
    </div>
  );
}
