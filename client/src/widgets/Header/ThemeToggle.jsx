import { useEffect, useId, useState } from 'react';
import styles from './ThemeToggle.module.css';

const root = document.documentElement;
const media = window.matchMedia('(prefers-color-scheme: dark)');
let manual = false;
try {
  manual = ['light', 'dark'].includes(localStorage.getItem('site-theme'));
} catch {
  // Private browsing may disable storage.
}

function ThemeToggle() {
  const mask = useId();
  const [dark, setDark] = useState(() => root.dataset.theme === 'dark');

  useEffect(() => {
    function followSystem() {
      if (manual) return;
      root.dataset.theme = media.matches ? 'dark' : 'light';
      setDark(media.matches);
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
      setDark(next === 'dark');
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

  return (
    <button className={styles.toggle} type="button" onClick={toggle}
      aria-label={dark ? 'Включить светлую тему' : 'Включить тёмную тему'}>
      <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
        <mask id={mask}>
          <rect width="32" height="32" fill="white" />
          <circle className={styles.cutout} cx="20" cy="12" r="9" />
        </mask>
        <circle className={styles.disc} cx="16" cy="16" r="10" fill="currentColor" mask={`url(#${mask})`} />
        {Array.from({ length: 12 }, (_, i) => (
          <g key={i} transform={`rotate(${i * 30} 16 16)`}>
            <path className={styles.ray} style={{ '--i': i }} d="M16 6V2" stroke="currentColor" />
          </g>
        ))}
      </svg>
    </button>
  );
}

export default ThemeToggle;
