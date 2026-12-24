import './Button.css';

function Button({ as: Component = 'button', variant = 'primary', rounded = 'none', className = '', children, ...props }) {
  const combinedClassName = variant === 'unstyled' ? className : [
    'button',
    `button--${variant}`,
    rounded !== 'none' && `button--rounded-${rounded}`,
    className,
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <Component type={Component === 'button' ? 'button' : undefined} className={combinedClassName} {...props}>
      {children}
    </Component>
  );
}

export default Button;
