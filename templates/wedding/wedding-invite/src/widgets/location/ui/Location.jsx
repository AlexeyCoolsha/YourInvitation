import { css } from '@invite/shared/styles/classes.js';
import { ButtonLink } from '@invite/shared/ui/Button';
import Heading from '@invite/shared/ui/Heading';
import { getImage } from '@invite/shared/config/media.js';
function getMapLink(value) {
  if (!value) return null;
  try {
    const link = new URL(value);
    return link.protocol === 'https:' && !link.username && !link.password ? link.href : null;
  } catch {
    return null;
  }
}

export default function Location({ id, data }) {
  const image = getImage(data.image);
  const link = getMapLink(data.mapUrl);

  return (
    <section id={id} className={css('section location')}>
      <div className={css('split split--center split--stacked')}>
        <div className={css('split__item split__item--stacked')}>
          {image && (
            <figure className={css('media-frame media-frame--notch location__media')}>
              <div className={css('media-frame__media')} style={{ backgroundImage: 'url(' + image + ')' }} />
            </figure>
          )}
          <div className={css('info-card location__info-card')}>
            <Heading className={css('info-card__title')}>{data.title}</Heading>
            <div className={css('info-card__rows')}>
              <span className={css('info-card__row')}>{data.name}</span>
              <span className={css('info-card__row')}>{data.address}</span>
            </div>
            {link && (
              <div className={css('info-card__button')}>
                <ButtonLink href={link} target="_blank" rel="noopener noreferrer">
                  {data.mapLabel || 'Открыть карту'}
                </ButtonLink>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
