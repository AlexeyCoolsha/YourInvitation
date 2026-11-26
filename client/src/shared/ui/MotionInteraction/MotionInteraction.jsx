import { motionTime } from '@s/lib/motion/motionController';
import styles from '@s/lib/motion/motion.module.css';

const variantClasses = {
  'soft-lift': styles.lift,
  micro: styles.micro,
  modal: styles.modalOpen,
  dropdown: styles.dropdownOpen,
};

/**
 * @param {{ as?: import('react').ElementType, variant?: 'soft-lift' | 'micro' | 'modal' | 'dropdown', active?: boolean, shadow?: boolean, duration?: number, className?: string, style?: import('react').CSSProperties, children?: import('react').ReactNode }} props
 */
function MotionInteraction({ as: Tag = 'div', variant = 'micro', active = true, shadow = false, duration, className, style, children, ...props }) {
  const motionClasses = [
    active && variantClasses[variant],
    active && shadow && variant === 'soft-lift' && styles.liftShadow,
    className,
  ].filter(Boolean).join(' ');

  return (
    <Tag
      {...props}
      className={motionClasses}
      style={{ ...style, '--motion-duration-override': motionTime(duration) }}
    >
      {children}
    </Tag>
  );
}

export default MotionInteraction;
