import { css } from '@invite/shared/styles/classes.js';
import { useEffect, useRef, useState } from 'react';
import { preload } from 'react-dom';
import { formatEventDate } from '@invite/entities/event';
import { getImage, getTrack } from '@invite/shared/config/media.js';
import { Decoration } from '@invite/shared/ui/Block';
import { Button, IconButton } from '@invite/shared/ui/Button';
import decoration from '@invite/shared/assets/images/CollageDecoration.svg';

function CollageStripe() {
  const path = useRef(null);
  useEffect(() => {
    const line = path.current;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      line.style.strokeDashoffset = '0';
      return;
    }
    let frame;
    function run() {
      frame = requestAnimationFrame(() => {
        line.style.strokeDashoffset = '0';
      });
    }
    const observer =
      window.IntersectionObserver &&
      new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            run();
            observer.disconnect();
          }
        },
        { threshold: 0.35 },
      );
    if (observer) observer.observe(line.closest('section'));
    else run();
    return () => {
      observer?.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <div className={css('collage-stripe')} aria-hidden="true">
      <svg className={css('collage-stripe__svg')} viewBox="0 0 549 917" fill="none">
        <path
          ref={path}
          style={{ '--collage-stripe-duration': '9500ms' }}
          d="M283.923 0.29048C251.09 46.2905 160.023 137.89 58.4233 136.29C-68.5767 134.29 13.9233 -107.21 299.423 223.29M481.423 519.79C559.423 690.957 635.023 1008.79 299.423 890.79"
          stroke="var(--invite-accent, #790F2E)"
          pathLength="1"
        />
      </svg>
    </div>
  );
}

function MusicButton({ music, playing, onToggle }) {
  const [hidden, setHidden] = useState(false);
  return (
    <IconButton
      className={css('audio-button', playing ? 'audio-button--pause' : 'audio-button--play')}
      aria-label={playing ? music.pauseLabel || 'Выключить музыку' : music.playLabel || 'Включить музыку'}
      aria-pressed={playing}
      onClick={() => {
        setHidden(true);
        onToggle();
      }}
    >
      <span className={css('audio-button__icon')} />
      <span className={css('audio-button__tooltip', hidden && 'hidden')} data-tooltip="" aria-hidden="true">
        <span className={css('audio-button__tooltip-text')}>выключить музыку</span>
        <span className={css('audio-button__tooltip-pointer')} />
      </span>
    </IconButton>
  );
}

function Opening({ event, data, onOpen }) {
  preload(getImage(data.image), { as: 'image' });
  const parts = ['day', 'month', 'year'].map((part) =>
    formatEventDate(event.startsAt, event.timeZone, event.locale, { [part]: '2-digit' }),
  );
  useEffect(() => {
    const name = css('no-scroll');
    document.body.classList.add(name);
    return () => document.body.classList.remove(name);
  }, []);
  return (
    <div
      className={css('intro-overlay')}
      style={{ '--intro-image': 'url(' + getImage(data.introImage ?? data.image) + ')' }}
    >
      <div className={css('intro-overlay__content')}>
        <h1 className={css('intro-overlay__title')}>
          {parts.map((part, i) => (
            <span key={i}>{part}</span>
          ))}
        </h1>
        <div className={css('intro-overlay__bottom')}>
          <Button className={css('intro-overlay__button button')} onClick={onOpen}>
            {data.openLabel || 'Открыть пригласительное'}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function Cover({ id, data, event, music, opened, onOpen }) {
  const audio = useRef(null);
  const [playing, setPlaying] = useState(false);
  const track = getTrack(music?.track);
  useEffect(() => {
    const player = audio.current;
    return () => player?.pause();
  }, [track]);
  function toggle() {
    const player = audio.current;
    if (!player) return;
    if (player.paused) player.play().catch(() => setPlaying(false));
    else player.pause();
  }
  return (
    <>
      {!opened ? (
        <Opening
          event={event}
          data={data}
          onOpen={() => {
            onOpen();
            toggle();
          }}
        />
      ) : (
        <section id={id} className={css('section collage collage--single')} aria-label={event.title}>
          <Decoration className={css('collage-decoration')} src={decoration} />
          <div className={css('collage__content')}>
            <CollageStripe />
            <div
              className={css('collage__single')}
              style={{ backgroundImage: 'url(' + getImage(data.image) + ')' }}
              aria-label={data.imageAlt || event.title}
            >
              <div className={css('collage__names')}>
                <span className={css('collage__name collage__name--top')}>{event.participants[0]}</span>
                <span className={css('collage__name collage__name--bottom')}>{event.participants[1]}</span>
              </div>
              {track && <MusicButton music={music} playing={playing} onToggle={toggle} />}
            </div>
          </div>
        </section>
      )}
      {track && (
        <audio
          ref={audio}
          src={track}
          preload="auto"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
        />
      )}
    </>
  );
}
