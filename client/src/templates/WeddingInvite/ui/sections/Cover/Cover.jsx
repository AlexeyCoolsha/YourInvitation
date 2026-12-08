import { useEffect, useId, useRef, useState } from 'react';
import { formatEventDate } from '@invite/model/event';
import Heading from '@invite/ui/components/Heading/Heading';
import decoration from '../../../assets/images/CollageDecoration.svg';
import styles from './Cover.module.css';

export default function Cover({ id, data = {}, event, music, onOpen }) {
  const [opened, setOpened] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const audio = useRef(null);
  const photo = useRef(null);
  const focusFrame = useRef(null);
  const errorId = useId();
  useEffect(() => {
    const player = audio.current;
    return () => { player?.pause(); cancelAnimationFrame(focusFrame.current); };
  }, []);
  const parts = ['day', 'month', 'year'].map(part => formatEventDate(event.startsAt, event.timeZone, event.locale, { [part]: '2-digit' }));
  async function toggleAudio() {
    if (!audio.current) return;
    if (!audio.current.paused) { audio.current.pause(); return; }
    try { await audio.current.play(); setAudioError(false); }
    catch { setPlaying(false); setAudioError(true); }
  }
  function open() {
    setOpened(true);
    onOpen?.();
    if (music?.src) void toggleAudio();
    focusFrame.current = requestAnimationFrame(() => photo.current?.focus({ preventScroll: true }));
  }
  const audioLabel = playing ? music?.pauseLabel || 'Выключить музыку' : music?.playLabel || 'Включить музыку';
  return (
    <section id={id} className={styles.root} aria-label={event.title}>
      {!opened ? <div className={styles.opening}>
        {(data.introImage || data.image) && <img src={data.introImage || data.image} className={styles.backdrop} alt="" width="800" height="1200" fetchPriority="high" />}
        <Heading as="h1" className={styles.date} aria-label={formatEventDate(event.startsAt, event.timeZone, event.locale, { dateStyle: 'long' })}>{parts.map((value, index) => <span key={index}>{value}</span>)}</Heading>
        <button type="button" className={styles.openButton} onClick={open}>{data.openLabel || 'Открыть пригласительное'}</button>
      </div> : <div className={styles.collage}>
        <img className={styles.decoration} src={decoration} alt="" aria-hidden="true" />
        <div className={styles.frame}>
          <div className={styles.stripe} aria-hidden="true"><svg className={styles.stripeSvg} viewBox="0 0 549 917" fill="none"><path d="M283.923 0.29048C251.09 46.2905 160.023 137.89 58.4233 136.29C-68.5767 134.29 13.9233 -107.21 299.423 223.29M481.423 519.79C559.423 690.957 635.023 1008.79 299.423 890.79" stroke="currentColor" pathLength="1" /></svg></div>
          {data.image && <img ref={photo} tabIndex={-1} className={styles.photo} src={data.image} alt={data.imageAlt || event.title} width="600" height="900" decoding="async" />}
          {(event.participants?.length > 0 || event.title) && <Heading as="h1" className={styles.names}>{event.participants?.length ? event.participants.map(person => <span key={person.id}>{person.name}</span>) : event.title}</Heading>}
          {music?.src && <button type="button" className={styles.audioButton} onClick={toggleAudio} aria-label={audioLabel} title={audioLabel} aria-pressed={playing} aria-describedby={audioError ? errorId : undefined}><span className={playing ? styles.pause : styles.play} aria-hidden="true" /></button>}
        </div>
        {audioError && <span className={styles.audioError} id={errorId} role="status">{music?.errorLabel || 'Музыка недоступна. Попробуйте ещё раз.'}</span>}
      </div>}
      {music?.src && <audio ref={audio} src={music.src} preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} onError={() => { setPlaying(false); setAudioError(true); }} />}
    </section>
  );
}
