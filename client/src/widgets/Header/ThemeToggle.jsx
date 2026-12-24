import { useEffect, useState } from 'react';
import styles from './ThemeToggle.module.css';

const root = document.documentElement;
const media = window.matchMedia('(prefers-color-scheme: dark)');
let manual = false;
try {
  manual = ['light', 'dark'].includes(localStorage.getItem('site-theme'));
} catch {
  // Private browsing may disable storage.
}

function ThemeToggle({ mobile = false }) {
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

  const label = dark ? 'Светлая' : 'Тёмная';
  const action = dark ? 'Включить светлую тему' : 'Включить тёмную тему';

  return (
    <button
      className={mobile ? styles.mobile : styles.toggle}
      type="button"
      onClick={toggle}
      aria-label={mobile ? label + ' тема. ' + action : action}
      title={action}
    >
      <svg
        viewBox="0 0 24 24"
        width={mobile ? 21 : 24}
        height={mobile ? 21 : 24}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {dark ? (
          <>
            <circle cx="12" cy="12" r="4.75" />
            <path d="M12 1.75v2.5m0 15.5v2.5M1.75 12h2.5m15.5 0h2.5M5 5l1.75 1.75m10.5 10.5L19 19M5 19l1.75-1.75m10.5-10.5L19 5" />
          </>
        ) : (
          <>
            <path d="M20.9 14.3A9.6 9.6 0 0 1 9.7 3.1a9.6 9.6 0 1 0 11.2 11.2Z" />
            <path d="M17 2l1.15 3.85L22 7l-3.85 1.15L17 12l-1.15-3.85L12 7l3.85-1.15Z" fill="currentColor" stroke="none" />
          </>
        )}
      </svg>
      {mobile && <span>{label}</span>}
    </button>
  );
}

export default ThemeToggle;
