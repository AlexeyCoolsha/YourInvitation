import PhoneMockup from '@su/PhoneMockup/PhoneMockup';
import styles from './TemplatePreview.module.css';

function TemplatePreview({ preview, priority = false }) {
  return (
    <div className={styles.root} data-preview-placeholder={preview.isPlaceholder || undefined}>
      {preview.isPlaceholder && <span className={styles.sampleLabel}>Демо-макет</span>}
      <PhoneMockup className={styles.phone}>
        {preview.src ? (
          <img
            className={[styles.image, preview.isPlaceholder && styles.photo].filter(Boolean).join(' ')}
            src={preview.src}
            srcSet={preview.srcSet}
            sizes={preview.srcSet ? '(max-width: 830px) 72px, 131px' : undefined}
            width={preview.width}
            height={preview.height}
            alt={preview.alt}
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            style={preview.objectPosition ? { objectPosition: preview.objectPosition } : undefined}
          />
        ) : (
          <div role="img" aria-label={preview.alt || 'Предпросмотр пока недоступен'} />
        )}
      </PhoneMockup>
    </div>
  );
}

export default TemplatePreview;
