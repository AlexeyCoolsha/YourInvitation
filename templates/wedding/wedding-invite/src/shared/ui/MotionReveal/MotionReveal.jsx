import { motionTime } from '@invite/shared/lib/motion/motionController';
import { useMotionReveal } from '@invite/shared/lib/motion/useMotionReveal';
import styles from '@invite/shared/lib/motion/motion.module.css';

const variantClasses = {
  'fade-in-up': undefined,
  'soft-blur-reveal': styles.blur,
  modal: styles.modal,
  dropdown: styles.dropdown,
};

/**
 * @param {{ as?: import('react').ElementType, variant?: 'fade-in-up' | 'soft-blur-reveal' | 'modal' | 'dropdown', trigger?: 'in-view' | 'mount', once?: boolean, threshold?: number, rootMargin?: string, duration?: number, delay?: number, className?: string, style?: import('react').CSSProperties, children?: import('react').ReactNode }} props
 */
function MotionReveal({ as: Tag = 'div', variant = 'fade-in-up', trigger, once, threshold, rootMargin, duration, delay, className, style, children, ...props }) {
  const motionRef = useMotionReveal({ trigger, once, threshold, rootMargin });

  return (
    <Tag
      {...props}
      ref={motionRef}
      data-motion-reveal=""
      className={[styles.reveal, variantClasses[variant], className].filter(Boolean).join(' ')}
      style={{
        ...style,
        '--motion-duration-override': motionTime(duration),
        '--motion-delay-override': motionTime(delay, 'delay'),
      }}
    >
      {children}
    </Tag>
  );
}

export default MotionReveal;
