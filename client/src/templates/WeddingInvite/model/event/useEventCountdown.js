import { useEffect, useState } from 'react';
import { getCountdown } from './event.js';

export function useEventCountdown(startsAt) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = globalThis.setInterval(() => setNow(Date.now()), 1000);
    return () => globalThis.clearInterval(timer);
  }, [startsAt]);
  return getCountdown(startsAt, now);
}
