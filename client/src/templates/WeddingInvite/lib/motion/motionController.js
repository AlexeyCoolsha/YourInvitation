// This standalone document scrolls through window, never a landing scrollport.
const getSiteScrollport = () => null;

const noop = () => {};
const transitionAttribute = 'data-page-transition';
const defaultThreshold = 0.2;
const bottomInsetFraction = 0.075;
const maxBatchRank = 12;
const maxDuration = 2000;
const maxDelay = 1000;
const maxPlaybackTime = maxDuration + maxDelay + 100;
const maxPreparationTime = 5000;

let viewportSubscription;

export function motionTime(value, kind = 'duration') {
  if (!Number.isFinite(value)) return undefined;
  return `${Math.max(0, Math.min(value, kind === 'duration' ? maxDuration : maxDelay))}ms`;
}

export function prefersReducedMotion() {
  try {
    return Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  } catch {
    return true;
  }
}

const pageTransitionActive = (root = globalThis.document?.documentElement) => root?.hasAttribute(transitionAttribute);

/** Start a finite CSS animation. Removing it always restores the base style. */
export function playMotion(element, rank) {
  if (pageTransitionActive() || prefersReducedMotion() || element.matches(':focus-within')) return noop;

  const finish = () => {
    clearTimeout(timeout);
    element.removeEventListener('animationend', onAnimationComplete);
    element.removeEventListener('animationcancel', onAnimationComplete);
    element.removeEventListener('focusin', finish);
    element.removeAttribute('data-motion-playing');
    if (rank !== undefined) element.style.removeProperty('--motion-index');
  };
  const onAnimationComplete = (event) => {
    if (event.target === element) finish();
  };
  const timeout = setTimeout(finish, maxPlaybackTime);

  if (rank !== undefined) element.style.setProperty('--motion-index', String(rank));
  element.addEventListener('animationend', onAnimationComplete);
  element.addEventListener('animationcancel', onAnimationComplete);
  element.addEventListener('focusin', finish);
  element.setAttribute('data-motion-playing', '');

  return finish;
}

/** One attribute and viewport subscription for all controllers on the page. */
function subscribeToViewport(root, callback) {
  if (!viewportSubscription) {
    const subscribers = new Set();
    const notify = (reason) => {
      for (const subscriber of subscribers) subscriber(reason);
    };
    const visualViewport = globalThis.visualViewport;
    const resize = () => notify('resize');
    let transitions;
    try {
      transitions = new globalThis.MutationObserver(() => notify('transition'));
      transitions.observe(root, { attributes: true, attributeFilter: [transitionAttribute] });
    } catch {
      transitions?.disconnect();
      // If the transition lifecycle cannot be observed, leave content visible.
      return null;
    }

    globalThis.addEventListener('resize', resize);
    visualViewport?.addEventListener('resize', resize);
    viewportSubscription = {
      subscribers,
      disconnect() {
        transitions.disconnect();
        globalThis.removeEventListener('resize', resize);
        visualViewport?.removeEventListener('resize', resize);
      },
    };
  }

  const subscription = viewportSubscription;
  subscription.subscribers.add(callback);
  return () => {
    subscription.subscribers.delete(callback);
    if (subscription.subscribers.size) return;
    subscription.disconnect();
    viewportSubscription = undefined;
  };
}

function readMargins(value, width, height) {
  const parts = typeof value === 'string' ? value.trim().split(/\s+/) : [];
  if (!parts.length || parts.length > 4 || !parts.every((part) => /^-?(?:\d+(?:\.\d+)?|\.\d+)(?:px|%)$/.test(part))) {
    return [0, 0, -Math.round(height * bottomInsetFraction), 0];
  }
  const [top, right = top, bottom = top, left = right] = parts;
  return [top, right, bottom, left].map((part, i) => (
    parseFloat(part) * (part.endsWith('%') ? (i % 2 ? width : height) / 100 : 1)
  ));
}

function readViewport(root, rootMargin, scrollport) {
  const width = root.clientWidth || globalThis.innerWidth || 1;
  const height = root.clientHeight || globalThis.innerHeight || 1;
  const portRect = scrollport?.getBoundingClientRect();
  const boxTop = portRect?.top ?? 0;
  const boxLeft = portRect?.left ?? 0;
  const boxRight = boxLeft + (scrollport ? scrollport.clientWidth : width);
  const boxBottom = boxTop + (scrollport ? scrollport.clientHeight : height);
  const visual = globalThis.visualViewport;
  const visualTop = visual?.offsetTop ?? 0;
  const visualLeft = visual?.offsetLeft ?? 0;
  const top = Math.max(boxTop, visualTop);
  const left = Math.max(boxLeft, visualLeft);
  const right = Math.max(left + 1, Math.min(boxRight, visualLeft + (visual?.width || width)));
  const bottom = Math.max(top + 1, Math.min(boxBottom, visualTop + (visual?.height || height)));
  const [mt, mr, mb, ml] = readMargins(rootMargin, right - left, bottom - top);
  const zoneTop = top - mt;
  const zoneLeft = left - ml;
  const zoneRight = Math.max(zoneLeft + 1, right + mr);
  const zoneBottom = Math.max(zoneTop + 1, bottom + mb);
  const lead = Math.min(160, Math.round((bottom - top) * 0.2));

  return {
    visible: { top, right, bottom, left },
    width: zoneRight - zoneLeft,
    height: zoneBottom - zoneTop,
    margin: `${boxTop - zoneTop}px ${zoneRight - boxRight}px ${zoneBottom - boxBottom}px ${boxLeft - zoneLeft}px`,
    preparationMargin: `${boxTop + lead - top}px ${right - boxRight}px ${bottom + lead - boxBottom}px ${boxLeft - left}px`,
  };
}

function overlaps(rect, viewport) {
  return rect.width > 0 && rect.height > 0 && rect.left < viewport.right
    && rect.right > viewport.left && rect.top < viewport.bottom && rect.bottom > viewport.top;
}

/** For oversized elements, compare against the reachable area, not the full section. */
function targetThreshold(rect, viewport, threshold) {
  return threshold * Math.min(1, viewport.width / Math.max(1, rect.width))
    * Math.min(1, viewport.height / Math.max(1, rect.height));
}

export function createMotionObserver({ once = true, threshold = defaultThreshold, rootMargin, group = false } = {}) {
  const root = globalThis.document?.documentElement;
  if (!root || prefersReducedMotion() || typeof globalThis.IntersectionObserver !== 'function') return null;

  const targets = new Map();
  const revealed = new WeakSet();
  const buckets = new Map();
  const pending = new Set();
  const ratio = Number.isFinite(threshold) ? Math.min(1, Math.max(0, threshold)) : defaultThreshold;
  let scrollport = getSiteScrollport();
  let viewport = readViewport(root, rootMargin, scrollport);
  let frame;
  let sizes;
  let preparation;

  function prepare(element, state) {
    if (state.disarm || prefersReducedMotion() || element.matches(':focus-within')) return;
    const finish = () => keepVisible(element, state);
    const timeout = setTimeout(finish, maxPreparationTime);
    state.disarm = () => {
      clearTimeout(timeout);
      element.removeEventListener('focusin', finish);
      element.removeAttribute('data-motion-armed');
      state.disarm = undefined;
    };
    element.addEventListener('focusin', finish);
    element.setAttribute('data-motion-armed', '');
  }

  function observePreparation(element) {
    try {
      if (!preparation) {
        const observer = new globalThis.IntersectionObserver((entries) => {
          if (observer !== preparation || pageTransitionActive(root)) return;
          for (const { target, isIntersecting } of entries) {
            const state = targets.get(target);
            if (!state?.bucket || revealed.has(target)) continue;
            if (!isIntersecting) {
              state.disarm?.();
              state.inView = false;
            } else if (!state.inView && !state.disarm) {
              if (overlaps(target.getBoundingClientRect(), viewport.visible)) keepVisible(target, state);
              else prepare(target, state);
            }
          }
        }, { root: scrollport, rootMargin: viewport.preparationMargin });
        preparation = observer;
      }
      preparation.observe(element);
    } catch {
      // Never hide content unless both observers are available.
    }
  }

  function detach(element, state) {
    const bucket = state.bucket;
    if (!bucket) return;
    bucket.observer.unobserve(element);
    bucket.elements.delete(element);
    state.bucket = undefined;
    if (!bucket.elements.size) {
      bucket.observer.disconnect();
      buckets.delete(bucket.threshold);
    }
  }

  function keepVisible(element, state) {
    state.disarm?.();
    state.initial = false;
    state.inView = true;
    if (!once) return;
    revealed.add(element);
    detach(element, state);
    preparation?.unobserve(element);
    sizes?.unobserve(element);
  }

  function flush() {
    frame = undefined;
    const batch = [...pending];
    pending.clear();
    if (pageTransitionActive(root)) return;
    // Re-rank a batch of newly visible elements, not the full list.
    batch.sort((a, b) => a.compareDocumentPosition(b) & 4 ? -1 : 1);
    let index = 0;
    batch.forEach((element) => {
      const state = targets.get(element);
      if (!state || state.inView || revealed.has(element)) return;
      const prepared = Boolean(state.disarm);
      keepVisible(element, state);
      if (!prepared) return;
      state.reset?.();
      state.reset = playMotion(element, group ? Math.min(index++, maxBatchRank) : undefined);
    });
  }

  function onEntries(bucket, entries) {
    if (buckets.get(bucket.threshold) !== bucket || pageTransitionActive(root)) return;
    const latest = new Map(entries.map((entry) => [entry.target, entry]));
    for (const [element, entry] of latest) {
      const state = targets.get(element);
      if (state?.bucket !== bucket) continue;
      const initial = state.initial;
      state.initial = false;
      if (!entry.isIntersecting || entry.intersectionRatio < bucket.threshold) {
        // Ignore the first contracted-root miss of a target already visible in the outer inset.
        if (!entry.isIntersecting && !initial) state.inView = false;
        pending.delete(element);
        continue;
      }
      if (state.inView) continue;
      if (initial || element.matches(':focus-within')) keepVisible(element, state);
      else pending.add(element);
    }
    if (!pending.size || frame !== undefined) return;
    if (typeof globalThis.requestAnimationFrame === 'function') frame = globalThis.requestAnimationFrame(flush);
    else flush();
  }

  function observe(element, state, rect = element.getBoundingClientRect()) {
    const required = targetThreshold(rect, viewport, ratio);
    if (state.bucket?.threshold === required) return;
    detach(element, state);
    state.initial = true;
    if (overlaps(rect, viewport.visible)) {
      keepVisible(element, state);
      if (once) return;
      state.initial = true;
    }

    let bucket = buckets.get(required);
    try {
      if (!bucket) {
        bucket = { threshold: required, elements: new Set() };
        const current = bucket;
        bucket.observer = new globalThis.IntersectionObserver((entries) => onEntries(current, entries), {
          threshold: required ? [0, required] : 0,
          root: scrollport,
          rootMargin: viewport.margin,
        });
        buckets.set(required, bucket);
      }
      bucket.observer.observe(element);
      bucket.elements.add(element);
      state.bucket = bucket;
      observePreparation(element);
    } catch {
      // No persistent hidden state when observation fails.
      if (bucket && !bucket.elements.size) buckets.delete(required);
    }
  }

  function clearObservers() {
    if (frame !== undefined) globalThis.cancelAnimationFrame?.(frame);
    frame = undefined;
    pending.clear();
    for (const { observer } of buckets.values()) observer.disconnect();
    buckets.clear();
    preparation?.disconnect();
    preparation = undefined;
    for (const state of targets.values()) {
      state.bucket = undefined;
      state.disarm?.();
    }
  }

  function refresh(reason) {
    const paused = pageTransitionActive(root);
    const nextPort = getSiteScrollport();
    const nextViewport = readViewport(root, rootMargin, nextPort);
    if (reason === 'resize' && nextPort === scrollport && nextViewport.margin === viewport.margin
      && nextViewport.width === viewport.width && nextViewport.height === viewport.height) return;
    clearObservers();
    scrollport = nextPort;
    viewport = nextViewport;
    for (const [element, state] of targets) {
      if (reason === 'transition') {
        state.reset?.();
        state.reset = undefined;
      }
      state.inView = false;
      if (!paused && !revealed.has(element)) observe(element, state);
    }
  }

  const unsubscribe = subscribeToViewport(root, refresh);
  if (!unsubscribe) return null;
  try {
    sizes = new globalThis.ResizeObserver((entries) => {
      if (pageTransitionActive(root)) return;
      for (const { target } of entries) {
        const state = targets.get(target);
        if (state && !revealed.has(target)) observe(target, state);
      }
    });
  } catch {
    // The viewport resize and first target measurement are still sufficient for fixed layouts.
  }

  return {
    add(element) {
      if (targets.has(element) || revealed.has(element)) return;
      const state = { initial: true, inView: false };
      targets.set(element, state);
      sizes?.observe(element);
      if (!pageTransitionActive(root)) observe(element, state);
    },
    remove(element) {
      const state = targets.get(element);
      if (!state) return;
      pending.delete(element);
      detach(element, state);
      preparation?.unobserve(element);
      state.disarm?.();
      sizes?.unobserve(element);
      state.reset?.();
      targets.delete(element);
    },
    disconnect() {
      unsubscribe();
      clearObservers();
      sizes?.disconnect();
      for (const state of targets.values()) state.reset?.();
      targets.clear();
    },
  };
}
