import styles from './StepNumber.module.css';

function StepNumber({ number }) {
  return (
    <span aria-hidden="true" className={styles.root}>
      {String(number).padStart(2, '0')}
    </span>
  );
}

export default StepNumber;
