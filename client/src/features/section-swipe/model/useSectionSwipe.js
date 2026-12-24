import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { normalizePathname, navigationRoutes } from '@s/config/siteRoutes';
import { prefersReducedMotion } from '@s/lib/motion/motionController';
import { displacement, minimumDuration, threshold, updatePull } from './pull.js';

export function useSectionSwipe(pathname) {
  const navigate = useNavigate();
  const [pull, setPull] = useState(null);
  const ripple = useRef(null);
  const start = useRef(null);
  const index = navigationRoutes.findIndex(({ path }) => path === normalizePathname(pathname));

  useEffect(() => () => {
    clearTimeout(start.current?.timer);
    cancelAnimationFrame(start.current?.frame);
  }, []);

  function reset() {
    clearTimeout(start.current?.timer);
    cancelAnimationFrame(start.current?.frame);
    start.current = null;
    setPull(null);
  }

  function cancel() {
    const gesture = start.current;
    if (gesture?.returning) return;
    if (!gesture?.pull || prefersReducedMotion()) return reset();
    clearTimeout(gesture.timer);
    gesture.returning = true;
    const initial = gesture.pull;
    const started = performance.now();
    // Critically damped return sampled at the display's refresh rate.
    function bounce(now) {
      const t = Math.max(0, now - started) / 42;
      const offset = initial.offset * (1 + t) * Math.exp(-t);
      if (Math.abs(offset) < 0.25) return reset();
      setPull({ ...initial, offset, ready: false });
      gesture.frame = requestAnimationFrame(bounce);
    }
    gesture.frame = requestAnimationFrame(bounce);
  }

  function onTouchStart(event) {
    reset();
    if (index < 0 || event.touches.length !== 1 || document.documentElement.hasAttribute('data-page-transition')) return;
    if (event.target.closest('input, textarea, select, [contenteditable], [role="dialog"]')) return;
    const { clientX, clientY } = event.touches[0];
    const { scrollTop, scrollHeight, clientHeight } = event.currentTarget;
    start.current = {
      index, clientX, clientY, time: performance.now(),
      above: Math.max(0, scrollTop),
      below: Math.max(0, scrollHeight - clientHeight - scrollTop),
    };
  }

  function arm(gesture) {
    if (gesture !== start.current || gesture.returning || !gesture.pull) return;
    gesture.pull = { ...gesture.pull, ready: true };
    setPull(gesture.pull);
    navigator.vibrate?.(12);
  }

  function onTouchMove(event) {
    const gesture = start.current;
    if (!gesture || gesture.returning) return;
    if (gesture.index !== index || window.visualViewport?.scale > 1) return reset();
    const { clientX, clientY } = event.changedTouches[0];
    const dy = gesture.clientY - clientY;
    const forward = dy > 0;
    const destination = navigationRoutes[index + Math.sign(dy)];
    const distance = Math.abs(dy) - (forward ? gesture.below : gesture.above);
    const { scrollTop, scrollHeight, clientHeight } = event.currentTarget;
    const atEdge = (forward ? scrollHeight - clientHeight - scrollTop : scrollTop) <= 2;
    const vertical = Math.abs(dy) > Math.abs(gesture.clientX - clientX);
    if (!destination || distance <= 0 || (!gesture.pull && (!atEdge || !vertical))) {
      clearTimeout(gesture.timer);
      gesture.timer = null;
      gesture.pull = null;
      gesture.peak = 0;
      gesture.trough = null;
      setPull(null);
      return;
    }

    const { ready, peak, trough } = updatePull({
      ready: Boolean(gesture.pull?.ready), peak: gesture.peak, trough: gesture.trough,
    }, distance);
    gesture.peak = peak;
    gesture.trough = trough;
    const offset = -Math.sign(dy) * displacement(distance, clientHeight);
    gesture.pull = { destination, forward, offset, ready };
    setPull(gesture.pull);
    if (ready) return;
    if (distance < threshold || gesture.trough != null) {
      clearTimeout(gesture.timer);
      gesture.timer = null;
    } else if (gesture.timer == null) {
      const remaining = minimumDuration - (performance.now() - gesture.time);
      if (remaining <= 0) arm(gesture);
      else gesture.timer = setTimeout(() => arm(gesture), remaining);
    }
  }

  function onTouchEnd(event) {
    const gesture = start.current;
    if (!gesture || gesture.returning) return;
    const final = gesture.pull;
    if (!final?.ready || event.touches.length || gesture.index !== index) return cancel();
    reset();
    if (ripple.current && !prefersReducedMotion()) {
      ripple.current.style.alignSelf = final.forward ? 'end' : 'start';
      const depth = Math.abs(final.offset);
      const shift = Math.min(7, Math.max(0, 16 - depth / 6));
      ripple.current.style.marginBlock = depth / 2 - shift - 32 + 'px';
      ripple.current.animate?.([
        { transform: 'scale(0.59375)', opacity: 1 },
        { transform: 'scale(20)', opacity: 0 },
      ], 500);
    }
    navigate(final.destination.path, { state: { enterFromEnd: !final.forward, swipeOffset: final.offset } });
  }

  return { pull, ripple, handlers: { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel: cancel } };
}
