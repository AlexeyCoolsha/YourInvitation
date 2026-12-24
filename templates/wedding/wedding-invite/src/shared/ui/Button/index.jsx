import { css } from '@invite/shared/styles/classes.js';
export function Button({ type = 'button', className = css('button'), ...props }) {
  return <button type={type} className={className} {...props} />;
}
export function ButtonLink(props) {
  return <a className={css('button')} {...props} />;
}
export function IconButton({ 'aria-label': label, ...props }) {
  return <Button aria-label={label} {...props} />;
}
