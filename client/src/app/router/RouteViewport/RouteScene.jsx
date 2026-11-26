import { Suspense, useLayoutEffect } from 'react';
import styles from './RouteViewport.module.css';

function RouteReady({ onReady }) {
  useLayoutEffect(() => {
    onReady?.();
  }, [onReady]);
  return null;
}

function RouteScene({ mode, entering, direction, location, renderPage, surfaceRef, snapshot, onReady, onComplete }) {
  const hidden = mode !== 'active';
  const style = snapshot && {
    '--route-old-x': `${snapshot.x}px`,
    '--route-old-y': `${snapshot.y}px`,
    '--route-old-width': `${snapshot.width}px`,
  };

  return (
    <div
      className={styles[mode]}
      style={style}
      inert={hidden || undefined}
      aria-hidden={hidden || undefined}
      data-route-scene={mode}
    >
      <div
        ref={surfaceRef}
        className={styles.surface}
        data-route-motion={entering ? 'enter' : mode === 'outgoing' ? 'exit' : undefined}
        data-route-direction={direction > 0 ? 'forward' : direction < 0 ? 'backward' : undefined}
        onAnimationEnd={onComplete && ((event) => {
          if (event.target === event.currentTarget) onComplete();
        })}
      >
        <Suspense fallback={hidden ? null : <p className={styles.loading} role="status">Загрузка страницы…</p>}>
          {renderPage(location)}
          <RouteReady onReady={onReady} />
        </Suspense>
      </div>
    </div>
  );
}

export default RouteScene;
