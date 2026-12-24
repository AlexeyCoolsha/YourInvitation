import { useEffect } from 'react';
import { useDarkTheme } from '@s/lib/useDarkTheme';

const root = document.documentElement;
const media = window.matchMedia('(prefers-color-scheme: dark)');
let manual = false;
try {
  manual = ['light', 'dark'].includes(localStorage.getItem('site-theme'));
} catch {
  // Private browsing may disable storage.
}

export function useThemeToggle() {
  const dark = useDarkTheme();

  useEffect(() => {
    function followSystem() {
      if (manual) return;
      root.dataset.theme = media.matches ? 'dark' : 'light';
    }
    followSystem();
    media.addEventListener('change', followSystem);
    return () => media.removeEventListener('change', followSystem);
  }, []);

  function toggle() {
    manual = true;
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    function apply() {
      root.dataset.theme = next;
      try {
        localStorage.setItem('site-theme', next);
      } catch {
        // Keep the choice for this tab.
      }
    }
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.startViewTransition(apply);
    } else {
      apply();
    }
  }

  return { dark, toggle };
}
