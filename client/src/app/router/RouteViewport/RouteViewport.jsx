import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigationType } from 'react-router';
import { getRouteDirection, normalizePathname } from '@s/config/siteRoutes';
import { prefersReducedMotion } from '@s/lib/motion/motionController';
import { getSiteScrollport } from '@s/lib/site-scroll/scrollport';
import { useRouteScroll } from '../useRouteScroll';
import RouteScene from './RouteScene';
import styles from './RouteViewport.module.css';

const transitionMarker = 'data-page-transition';

function RouteViewport({ renderPage }) {
  const location = useLocation();
  const action = useNavigationType();
  const root = useRef(null);
  const liveSurface = useRef(null);
  const lastCommitted = useRef(0);
  const { activate, remember } = useRouteScroll(location.key);
  const [state, setState] = useState(() => ({
    request: location,
    sequence: 0,
    active: { id: 0, location, action },
    pending: null,
    transition: null,
  }));
  const appliedScene = useRef(null);

  if (state.request !== location) {
    // Keep rendering the active scene while an incoming Suspense boundary resolves.
    const samePage = normalizePathname(state.active.location.pathname) === normalizePathname(location.pathname);
    const sequence = samePage ? state.sequence : state.sequence + 1;
    setState({
      request: location,
      sequence,
      active: samePage ? { ...state.active, location, action, preserveScroll: true } : state.active,
      pending: samePage ? null : { id: sequence, location, action },
      transition: samePage ? state.transition : null,
    });
  }

  const commit = useCallback(() => {
    const { active, pending } = state;
    if (!pending || pending.id === lastCommitted.current) return;
    lastCommitted.current = pending.id;
    remember();

    const direction = getRouteDirection(active.location.pathname, pending.location.pathname);
    const rect = direction && !prefersReducedMotion() && liveSurface.current?.getBoundingClientRect();
    // Preserve the old surface's position within the relevant viewport.
    const portRect = rect && getSiteScrollport()?.getBoundingClientRect();
    const transition = rect ? {
      id: pending.id,
      from: active,
      swipeOffset: portRect && pending.action === 'PUSH' ? pending.location.state?.swipeOffset : undefined,
      direction,
      snapshot: { x: rect.x - (portRect?.x ?? 0), y: rect.y - (portRect?.y ?? 0), width: rect.width },
    } : null;

    setState((current) => current.pending === pending
      ? { ...current, active: pending, pending: null, transition }
      : current);
  }, [remember, state]);

  const finish = useCallback((id) => {
    setState((current) => current.transition?.id === id ? { ...current, transition: null } : current);
  }, []);

  useLayoutEffect(() => {
    const { active, transition } = state;
    document.documentElement.toggleAttribute(transitionMarker, Boolean(transition));
    if (appliedScene.current !== active) {
      appliedScene.current = active;
      activate(active.location.key, active.action, active.preserveScroll, active.location.state?.enterFromEnd);
    }

    if (transition) {
      const viewport = root.current;
      const port = getSiteScrollport();
      const relativeTop = viewport.getBoundingClientRect().top - (port?.getBoundingClientRect().top ?? 0);
      viewport.style.setProperty('--route-clip-top', `${Math.max(0, relativeTop)}px`);
      if (port) {
        viewport.style.setProperty('--route-layer-top', `${-relativeTop}px`);
        viewport.style.setProperty('--route-layer-height', `${port.clientHeight}px`);
      }
    }
  }, [activate, state]);

  useLayoutEffect(() => {
    if (!state.transition) return;
    const id = state.transition.id;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const stopIfReduced = () => { if (media.matches) finish(id); };
    media.addEventListener('change', stopIfReduced);
    const timeout = window.setTimeout(() => finish(id), 800);
    return () => {
      media.removeEventListener('change', stopIfReduced);
      window.clearTimeout(timeout);
    };
  }, [finish, state.transition]);

  useLayoutEffect(() => () => document.documentElement.removeAttribute(transitionMarker), []);

  const { active, pending, transition } = state;
  const scenes = [];
  if (transition) {
    scenes.push(<RouteScene
      key={transition.from.id}
      mode="outgoing"
      direction={transition.direction}
      snapshot={transition.snapshot}
      location={transition.from.location}
      renderPage={renderPage}
    />);
  }
  scenes.push(<RouteScene
    key={active.id}
    mode="active"
    entering={Boolean(transition)}
    direction={transition?.direction}
    location={active.location}
    renderPage={renderPage}
    surfaceRef={liveSurface}
    onComplete={transition && (() => finish(transition.id))}
  />);
  if (pending) {
    scenes.push(<RouteScene
      key={pending.id}
      mode="pending"
      location={pending.location}
      renderPage={renderPage}
      onReady={commit}
    />);
  }

  return <div
    ref={root}
    className={styles.root}
    style={transition?.swipeOffset ? { '--swipe-offset': transition.swipeOffset + 'px' } : undefined}
    data-vertical={transition?.swipeOffset ? transition.direction : undefined}
  >{scenes}</div>;
}

export default RouteViewport;
