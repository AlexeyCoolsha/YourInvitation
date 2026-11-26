import './Container.css';

function Container({ className, children, ...props }) {
  return (
    <div {...props} className={['container', className].filter(Boolean).join(' ')}>
      {children}
    </div>
  );
}

export default Container;
