import { motionTime } from '@s/lib/motion/motionController';
import { useMotionGroup } from '@s/lib/motion/useMotionGroup';
import styles from '@s/lib/motion/motion.module.css';

/**
 * @param {{ as?: import('react').ElementType, variant?: 'stagger-reveal' | 'stagger-grid-reveal', once?: boolean, threshold?: number, rootMargin?: string, duration?: number, interval?: number, maxDelay?: number, className?: string, style?: import('react').CSSProperties, children?: import('react').ReactNode }} props
 */
function MotionGroup({ as: Tag = 'div', variant = 'stagger-reveal', once, threshold, rootMargin, duration, interval, maxDelay, className, style, children, ...props }) {
  const motionRef = useMotionGroup({ once, threshold, rootMargin });
  const grid = variant === 'stagger-grid-reveal' && styles.grid;

  return (
    <Tag
      {...props}
      ref={motionRef}
      data-motion-group=""
      className={[styles.group, grid, className].filter(Boolean).join(' ')}
      style={{
        ...style,
        '--motion-group-duration': motionTime(duration),
        '--motion-interval-override': motionTime(interval, 'delay'),
        '--motion-limit-override': motionTime(maxDelay, 'delay'),
      }}
    >
      {children}
    </Tag>
  );
}

export default MotionGroup;
