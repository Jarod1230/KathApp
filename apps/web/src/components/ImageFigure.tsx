import { useTranslation } from 'react-i18next';
import { parseImageLicense, type ImageView } from '@kathapp/shared';
import { apiAssetUrl } from '../lib/api';

/**
 * Pictures and their credits (ADR 0007).
 *
 * Every freely licensed picture must carry its creator, its license with a
 * link and its source wherever it is shown large. Thumbnails in lists carry
 * the same line as a tooltip, and the credits page lists everything.
 */

/** Plain-text credit, for tooltips: "Foto: X · CC BY-SA 4.0 · Wikimedia Commons". */
export function useImageCreditText(): (image: ImageView) => string {
  const { t } = useTranslation('entity');
  return (image) => {
    const license = parseImageLicense(image.license);
    return [
      `${t('images.photo')}: ${image.creator ?? t('images.unknownCreator')}`,
      license?.label ?? t('images.publicDomain'),
      sourceName(image.sourceUrl),
    ].join(' · ');
  };
}

function sourceName(url: string): string {
  try {
    const host = new URL(url).hostname;
    return host === 'commons.wikimedia.org' ? 'Wikimedia Commons' : host;
  } catch {
    return url;
  }
}

export function ImageCredit({ image, className = '' }: { image: ImageView; className?: string }) {
  const { t } = useTranslation('entity');
  const license = parseImageLicense(image.license);
  return (
    <span
      data-testid="image-credit"
      className={`flex flex-wrap gap-x-1.5 text-xs leading-relaxed text-muted ${className}`}
    >
      <span>
        {t('images.photo')}: {image.creator ?? t('images.unknownCreator')}
      </span>
      <span aria-hidden="true">·</span>
      {license?.url ? (
        <a href={license.url} rel="license noopener noreferrer" target="_blank">
          {license.label}
        </a>
      ) : (
        <span>{license?.label ?? t('images.publicDomain')}</span>
      )}
      <span aria-hidden="true">·</span>
      <a href={image.sourceUrl} rel="noopener noreferrer" target="_blank">
        {t('images.source')}: {sourceName(image.sourceUrl)}
      </a>
    </span>
  );
}

/**
 * A large picture with caption and credit. The frame reserves the image's own
 * aspect ratio so the page does not jump while it loads.
 */
export function ImageFigure({
  image,
  variant = 'large',
  className = '',
  imgClassName = '',
  priority = false,
}: {
  image: ImageView;
  variant?: 'large' | 'thumb';
  className?: string;
  imgClassName?: string;
  priority?: boolean;
}) {
  const src = variant === 'large' ? image.src : image.thumbSrc;
  const width = variant === 'large' ? image.width : image.thumbWidth;
  const height = variant === 'large' ? image.height : image.thumbHeight;
  return (
    <figure className={`flex flex-col gap-2.5 ${className}`}>
      <div className="image-frame">
        <img
          src={apiAssetUrl(src)}
          alt={image.alt ?? ''}
          width={width}
          height={height}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          className={`block h-auto w-full ${imgClassName}`}
        />
      </div>
      <figcaption className="flex flex-col gap-1">
        {image.caption ? (
          <span className="font-serif text-[0.9375rem] italic leading-snug text-text">
            {image.caption}
          </span>
        ) : null}
        <ImageCredit image={image} />
      </figcaption>
    </figure>
  );
}

/** Small picture for list rows; the credit is in the tooltip. */
export function ImageThumb({
  image,
  className = '',
}: {
  image: ImageView;
  className?: string;
}) {
  const credit = useImageCreditText()(image);
  return (
    <img
      src={apiAssetUrl(image.thumbSrc)}
      alt={image.alt ?? ''}
      title={credit}
      width={image.thumbWidth}
      height={image.thumbHeight}
      loading="lazy"
      decoding="async"
      className={`object-cover ${className}`}
    />
  );
}
