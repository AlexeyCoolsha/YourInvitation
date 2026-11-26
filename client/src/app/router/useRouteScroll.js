import { useCallback, useLayoutEffect, useRef } from 'react';
import { getSiteScrollport, siteScrollportId } from '@s/lib/site-scroll/scrollport';

export function useRouteScroll(initialKey) {
  const currentKey = useRef(initialKey);
  const positions = useRef(new Map());
  const cancelReset = useRef(null);

  const remember = useCallback(() => {
    const port = getSiteScrollport();
    positions.current.set(currentKey.current, {
      left: port ? port.scrollLeft : window.scrollX,
      top: port ? port.scrollTop : window.scrollY,
    });
  }, []);

  useLayoutEffect(() => {
    const history = window.history;
    const nativeRestoration = history.scrollRestoration;
    if (nativeRestoration) history.scrollRestoration = 'manual';
    const port = document.getElementById(siteScrollportId);
    window.addEventListener('scroll', remember, { passive: true });
    port?.addEventListener('scroll', remember, { passive: true });
    remember();
    return () => {
      cancelReset.current?.();
      window.removeEventListener('scroll', remember);
      port?.removeEventListener('scroll', remember);
      if (nativeRestoration) history.scrollRestoration = nativeRestoration;
    };
  }, [remember]);

  const activate = useCallback((key, action, preserveScroll) => {
    cancelReset.current?.();
    if (preserveScroll) remember();
    currentKey.current = key;
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';

    if (!preserveScroll || action === 'POP') {
      const saved = action === 'POP' ? positions.current.get(key) : null;
      const position = saved ?? { left: 0, top: 0 };
      const port = getSiteScrollport();
      if (port) {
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
