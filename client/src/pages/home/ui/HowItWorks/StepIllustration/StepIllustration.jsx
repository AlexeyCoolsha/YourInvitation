import styles from './StepIllustration.module.css';

function StepIllustration({ desktop, mobile, kind }) {
  return (
    <picture className={[styles.root, styles[kind]].filter(Boolean).join(' ')}>
      <source media="(max-width: 830px)" srcSet={mobile} />
      <img src={desktop} alt="" loading="lazy" decoding="async" />
    </picture>
  );
}

export default StepIllustration;
