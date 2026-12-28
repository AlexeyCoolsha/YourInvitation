import { useSyncExternalStore } from 'react';
import { useLocation } from 'react-router';
import Container from '@su/Container';
import { mobileLayoutQuery, siteScrollportId } from '@s/lib/site-scroll/scrollport';
import Header from '@/widgets/Header';
import SiteNavigation from '@/widgets/SiteNavigation';
import { SwipeActions, useSectionSwipe } from '@/features/section-swipe';
import styles from './SiteLayout.module.css';

function subscribeToLayout(listener) {
  const media = window.matchMedia(mobileLayoutQuery);
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
}

const isMobile = () => window.matchMedia(mobileLayoutQuery).matches;
const isServerMobile = () => false;

function SiteLayout({ children, renderPage }) {
  const mobile = useSyncExternalStore(subscribeToLayout, isMobile, isServerMobile);
  const { pathname } = useLocation();
  const { pull, ripple, handlers } = useSectionSwipe(pathname);
  const compactMobileHeader = ['/templates', '/about', '/contacts'].includes(pathname.replace(/\/+$/, ''));
  return (
    <Container className={styles.root}>
      <div
        id={siteScrollportId}
        className={styles.scrollport}
        style={mobile && pull ? { '--pull-offset': pull.offset + 'px' } : undefined}
        data-pulling={mobile && pull ? '' : undefined}
        {...(mobile && handlers)}
      >
        <Header navigation={!mobile && <SiteNavigation />} compactOnMobile={compactMobileHeader} />
        {children}
      </div>
      {mobile && <SwipeActions pull={pull} ripple={ripple} renderPage={renderPage} />}
      {mobile && <SiteNavigation mobile />}
    </Container>
  );
}

export default SiteLayout;
