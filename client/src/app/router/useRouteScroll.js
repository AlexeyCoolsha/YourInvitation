import { useCallback, useLayoutEffect, useRef } from 'react';
import { getSiteScrollport, siteScrollportId, mobileLayoutQuery } from '@s/lib/site-scroll/scrollport';

import { readRoutePosition, saveRoutePosition } from './routeScrollStorage.js';

// SPA transitions stay in memory; full-document invitation links use a numeric snapshot.
const positions = new Map();

export function useRouteScroll(initialKey) {
  const currentKey = useRef(initialKey);
  const layoutPort = useRef(null);
  const cancelReset = useRef(null);

  const remember = useCallback(() => {
    const port = window.matchMedia(mobileLayoutQuery).matches ? layoutPort.current : null;
    positions.set(currentKey.current, {
      left: port ? port.scrollLeft : window.scrollX,
      top: port ? port.scrollTop : window.scrollY,
    });
  }, []);

  useLayoutEffect(() => {
    const history = window.history;
    const nativeRestoration = history.scrollRestoration;
    if (nativeRestoration) history.scrollRestoration = 'manual';
    const port = document.getElementById(siteScrollportId);
    layoutPort.current = port;
    window.addEventListener('scroll', remember, { passive: true });
    port?.addEventListener('scroll', remember, { passive: true });
    const saveBeforeLeaving = () => {
      remember();
      saveRoutePosition(currentKey.current, positions.get(currentKey.current));
    };
    window.addEventListener('pagehide', saveBeforeLeaving);
    return () => {
      window.removeEventListener('pagehide', saveBeforeLeaving);
      remember();
      cancelReset.current?.();
      window.removeEventListener('scroll', remember);
      port?.removeEventListener('scroll', remember);
      if (nativeRestoration) history.scrollRestoration = nativeRestoration;
    };
  }, [remember]);

  const activate = useCallback((key, action, preserveScroll, enterFromEnd) => {
    cancelReset.current?.();
    if (preserveScroll) remember();
    currentKey.current = key;
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';

    if (!preserveScroll || action === 'POP') {
      const fromAnotherDocument = performance.getEntriesByType('navigation')[0]?.type === 'back_forward';
      const saved = action === 'POP' ? positions.get(key) ?? (fromAnotherDocument ? readRoutePosition(key) : null) : null;
      const position = saved ?? { left: 0, top: 0 };
      const port = getSiteScrollport();
      if (port) {
        if (enterFromEnd && action !== 'POP') position.top = Math.max(0, port.scrollHeight - port.clientHeight);
        // End momentum on the old content before restoring the new route.
        port.setAttribute('data-route-scroll-reset', '');
        port.scrollTo({ ...position, behavior: 'auto' });
        const frame = window.requestAnimationFrame(() => {
          if (port.scrollTop !== position.top || port.scrollLeft !== position.left) {
            port.scrollTo({ ...position, behavior: 'auto' });
          }
          port.removeAttribute('data-route-scroll-reset');
          cancelReset.current = null;
          remember();
        });
        cancelReset.current = () => {
          window.cancelAnimationFrame(frame);
          port.removeAttribute('data-route-scroll-reset');
          cancelReset.current = null;
        };
      } else {
        window.scrollTo({ ...position, behavior: 'instant' });
      }
    }
    remember();
  }, [remember]);

  return { activate, remember };
}
