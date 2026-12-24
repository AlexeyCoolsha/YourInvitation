import { useDarkTheme } from '@s/lib/useDarkTheme';
import desktop from '@sas/images/hero-background-desktop-optimized.webp';
import mobile from '@sas/images/hero-background-mobile-optimized.webp';
import espresso from '@sas/images/hero-desktop-espresso.webp';
import mobileEspresso from '@sas/images/hero-mobile-espresso.webp';
import styles from './HeroBackdrop.module.css';

function HeroBackdrop() {
  const dark = useDarkTheme();
  return (
    <div className={styles.root} aria-hidden="true">
      <div className={styles.scene}>
        <picture className={styles.background}>
          <source media="(max-width: 830px)" srcSet={mobileEspresso} width="700" height="1240" />
          <img src={espresso} width="1440" height="627" alt="" fetchPriority={dark ? 'high' : 'low'} />
        </picture>
        <picture className={styles.original}>
          <source media="(max-width: 830px)" srcSet={mobile} width="350" height="620" />
          <img src={desktop} width="1440" height="627" alt="" fetchPriority="high" />
        </picture>
      </div>
    </div>
  );
}

export default HeroBackdrop;
