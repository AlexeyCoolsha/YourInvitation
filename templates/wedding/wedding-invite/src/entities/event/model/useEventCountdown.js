import { useEffect, useState } from 'react';
import { getCountdown } from './event.js';

export function useEventCountdown(startsAt) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const target = Date.parse(startsAt);
    const timer = globalThis.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= target) globalThis.clearInterval(timer);
    }, 1000);
    return () => globalThis.clearInterval(timer);
  }, [startsAt]);
  return getCountdown(startsAt, now);
}
