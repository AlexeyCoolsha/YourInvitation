import { useId } from 'react';
import HeroBackdrop from './HeroBackdrop/HeroBackdrop';
import HeroContent from './HeroContent/HeroContent';
import styles from './HeroSection.module.css';

function HeroSection() {
  const headingId = useId();

  return (
    <section className={styles.root} aria-labelledby={headingId}>
      <HeroBackdrop />
      <HeroContent headingId={headingId} />
    </section>
  );
}

export default HeroSection;
