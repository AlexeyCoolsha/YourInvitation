import { useSyncExternalStore } from 'react';
import Container from '@su/Container/Container';
import { mobileLayoutQuery, siteScrollportId } from '@s/lib/site-scroll/scrollport';
import Header from '@/widgets/Header/Header';
import HeaderNavigation from '@/widgets/Header/HeaderNavigation/HeaderNavigation';
import styles from './SiteLayout.module.css';

function subscribeToLayout(listener) {
  const media = window.matchMedia(mobileLayoutQuery);
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
}

const isMobile = () => window.matchMedia(mobileLayoutQuery).matches;
const isServerMobile = () => false;

function SiteLayout({ children }) {
  const mobile = useSyncExternalStore(subscribeToLayout, isMobile, isServerMobile);
  return (
    <Container className={styles.root}>
      <div id={siteScrollportId} className={styles.scrollport}>
        <Header showNavigation={!mobile} />
        {children}
      </div>
      {mobile && <HeaderNavigation />}
    </Container>
  );
}

export default SiteLayout;
