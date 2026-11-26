import { useCallback } from 'react';
import { createMotionObserver } from './motionController';

/**
 * @param {{ once?: boolean, threshold?: number, rootMargin?: string }} options
 * @returns {import('react').RefCallback<HTMLElement>}
 */
export function useMotionGroup({ once = true, threshold, rootMargin } = {}) {
  return useCallback((root) => {
    if (!root) return;
    const observer = createMotionObserver({ once, threshold, rootMargin, group: true });
    if (!observer) return;

    const canObserve = (element) => !element.hasAttribute('data-motion-reveal')
      && !element.hasAttribute('data-motion-group');
    const children = new Set();
    const syncChildren = () => {
      const next = new Set(Array.from(root.children).filter(canObserve));
      for (const element of children) {
        if (!next.has(element)) {
          observer.remove(element);
          children.delete(element);
        }
      }
      for (const element of next) {
        if (!children.has(element)) {
          observer.add(element);
          children.add(element);
        }
      }
    };
    syncChildren();

    let changes;
    try {
      if (typeof globalThis.MutationObserver === 'function') {
        changes = new globalThis.MutationObserver(syncChildren);
        changes.observe(root, { childList: true });
      }
    } catch {
      // Initial children are still observed and future nodes stay visible.
      changes?.disconnect();
    }

    return () => {
      changes?.disconnect();
      observer.disconnect();
    };
  }, [once, threshold, rootMargin]);
}
