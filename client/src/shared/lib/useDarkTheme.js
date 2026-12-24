import { useSyncExternalStore } from 'react';

function subscribe(listener) {
  const observer = new MutationObserver(listener);
  observer.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

const isDark = () => document.documentElement.dataset.theme === 'dark';

export function useDarkTheme() {
  return useSyncExternalStore(subscribe, isDark);
}
