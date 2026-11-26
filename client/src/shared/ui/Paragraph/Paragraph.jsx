import styles from './Paragraph.module.css';

function Paragraph({ className, children, ...props }) {
  return (
    <p {...props} className={[styles.root, className].filter(Boolean).join(' ')}>
      {children}
    </p>
  );
}

export default Paragraph;
