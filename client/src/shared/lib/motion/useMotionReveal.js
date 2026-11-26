import { useCallback } from 'react';
import { createMotionObserver, playMotion } from './motionController';

/**
 * @param {{ trigger?: 'in-view' | 'mount', once?: boolean, threshold?: number, rootMargin?: string }} options
 * @returns {import('react').RefCallback<HTMLElement>}
 */
export function useMotionReveal({ trigger = 'in-view', once = true, threshold, rootMargin } = {}) {
  return useCallback((element) => {
    if (!element) return;
    if (trigger === 'mount') return playMotion(element);

    const observer = createMotionObserver({ once, threshold, rootMargin });
    if (!observer) return;
    observer.add(element);
    return () => observer.disconnect();
  }, [trigger, once, threshold, rootMargin]);
}
