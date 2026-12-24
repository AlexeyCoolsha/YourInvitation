import { memo } from 'react';
import styles from './SwipeActions.module.css';

const PagePreview = memo(function PagePreview({ renderPage, path }) {
  return <div className={styles.page}>{renderPage(path)}</div>;
});

function SwipeActions({ pull, ripple, renderPage }) {
  const depth = Math.abs(pull?.offset ?? 0);
  const reveal = pull?.ready ? 1 : Math.min(1, Math.max(0, (depth - 28) / 28));
  return (
    <>
      <div aria-hidden="true" ref={ripple} className={styles.ripple} />
      {pull && (
        <div
          aria-hidden="true"
          inert
          className={styles.strip}
          data-edge={pull.forward ? 'bottom' : 'top'}
          data-ready={pull.ready}
          style={{
            '--depth': depth + 'px',
            '--reveal': reveal,
            '--label-opacity': Math.min(1, Math.max(0, (depth - 46) / 10)),
            '--turn': (-135 + 135 * reveal) + (pull.forward ? 0 : 180) + 'deg',
          }}
        >
          <PagePreview renderPage={renderPage} path={pull.destination.path} />
          <div className={styles.action}>
            <div className={styles.target}>
              <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor"
                strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
                <path d="M11 20V2m-8 8 8-8 8 8" />
              </svg>
            </div>
            <span>{pull.destination.label}</span>
          </div>
        </div>
      )}
    </>
  );
}

export default SwipeActions;
