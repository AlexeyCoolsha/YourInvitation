import { css } from '@invite/shared/styles/classes.js';
import { useEffect, useRef } from 'react';
import { Block, Decoration } from '@invite/shared/ui/Block';
import first from '@invite/shared/assets/images/timeline-decoration--first.svg';
import second from '@invite/shared/assets/images/timeline-decoration--second.svg';
import { stripeOffset } from './progress.js';

function TimelineStripe() {
  const path = useRef(null);
  useEffect(() => {
    const line = path.current;
    const section = line.closest('section');
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame;
    let active = false;
    let lastOffset;
    function update() {
      frame = undefined;
      const { top, height } = section.getBoundingClientRect();
      const offset = stripeOffset(top, height, window.innerHeight);
      if (lastOffset === offset) return;
      lastOffset = offset;
      line.style.strokeDashoffset = offset;
    }
    function schedule() {
      frame ??= requestAnimationFrame(update);
    }
    function observe(visible) {
      if (visible === active) return;
      active = visible;
      if (active) {
        window.addEventListener('scroll', schedule, { passive: true });
        window.addEventListener('resize', schedule);
        schedule();
      } else {
        window.removeEventListener('scroll', schedule);
        window.removeEventListener('resize', schedule);
        cancelAnimationFrame(frame);
        frame = undefined;
      }
    }
    const observer = new IntersectionObserver(([entry]) => observe(entry.isIntersecting), {
      rootMargin: '200px 0px',
    });
    function sync() {
      observer.disconnect();
      observe(false);
      if (!motion.matches) observer.observe(section);
    }
    sync();
    motion.addEventListener('change', sync);
    return () => {
      observer.disconnect();
      motion.removeEventListener('change', sync);
      observe(false);
    };
  }, []);
  return (
    <div className={css('timeline-stripe')} aria-hidden="true">
      <svg className={css('timeline-stripe__svg')} viewBox="0 0 801 1464" fill="none">
        <path
          ref={path}
          d="M800.344 0.464339C589.178 84.7977 171.244 280.264 188.844 387.464C210.844 521.464 569.344 494.964 520.844 637.964C472.344 780.964 155.844 769.195 155.844 883.964C155.844 970.464 674.187 1261.86 698.844 1200.96C731.844 1119.46 558.344 1136.96 426.344 1200.96C320.744 1252.16 90.5111 1377.8 0.344391 1463.46"
          stroke="var(--invite-accent, #790F2E)"
          pathLength="1"
        />
      </svg>
    </div>
  );
}
function TimelineItem({ item, position }) {
  return (
    <Block
      className={css('block--align-left event', 'event--' + position)}
      upper={item.time}
      title={item.title}
      text={item.text}
    />
  );
}
const positions = ['left', 'left', 'right', 'left', 'left', 'right-offset'];
export default function Timeline({ id, data }) {
  return (
    <section id={id} className={css('section timeline')}>
      <Decoration src={first} className={css('timeline-decoration timeline-decoration--first')} />
      <Decoration src={second} className={css('timeline-decoration timeline-decoration--second')} />
      <TimelineStripe />
      <Block title={data.title} />
      <div className={css('timeline-grid')}>
        {data.items?.map((item, i) => (
          <TimelineItem key={item.time + item.title} position={positions[i] || 'left'} item={item} />
        ))}
      </div>
    </section>
  );
}
