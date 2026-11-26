import desktop from '@sas/images/hero-background-desktop-optimized.webp';
import mobile from '@sas/images/hero-background-mobile-optimized.webp';
import styles from './HeroBackdrop.module.css';

function HeroBackdrop() {
  return (
    <picture className={styles.root}>
      <source media="(max-width: 830px)" srcSet={mobile} width="350" height="620" />
      <img src={desktop} width="1440" height="627" alt="" fetchPriority="high" />
    </picture>
  );
}

export default HeroBackdrop;
