import styles from './StepNumber.module.css';

function StepNumber({ number, className = styles.root }) {
  return (
    <span aria-hidden="true" className={className}>
      {String(number).padStart(2, '0')}
    </span>
  );
}

export default StepNumber;
