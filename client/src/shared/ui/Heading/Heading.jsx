import styles from './Heading.module.css';

function Heading({ as: Tag = 'h2', className, children, ...props }) {
  return (
    <Tag {...props} className={[styles.root, className].filter(Boolean).join(' ')}>
      {children}
    </Tag>
  );
}

export default Heading;
