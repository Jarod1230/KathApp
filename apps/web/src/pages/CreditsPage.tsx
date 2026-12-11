import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { SEARCH_MAX_LIMIT } from '@kathapp/shared';
import { Banner, EmptyState, ImageCredit, ImageThumb, PageHeader } from '../components';
import { listImageCredits } from '../lib/api';
import { detailRoute } from '../lib/detailRoute';

/**
 * Bildnachweise (ADR 0007): every published picture with creator, license and
 * source in one place. Lists show thumbnails without a visible credit line,
 * so this page is where the attribution is complete.
 */
export function CreditsPage() {
  const { t, i18n } = useTranslation('entity');
  const locale = i18n.language === 'en' ? 'en' : 'de';
  const query = useQuery({
    queryKey: ['image-credits', locale],
    queryFn: () => listImageCredits({ locale, limit: SEARCH_MAX_LIMIT }),
  });
  const items = query.data?.items ?? [];

  return (
    <section className="flex flex-col gap-8">
      <PageHeader title={t('images.creditsTitle')} lead={t('images.creditsIntro')} />

      {query.isLoading && <p className="text-sm text-muted">{t('images.creditsLoading')}</p>}
      {query.isError && <Banner tone="error">{t('images.creditsError')}</Banner>}
      {query.data && items.length === 0 && <EmptyState message={t('images.creditsEmpty')} />}

      {items.length > 0 && (
        <ul className="card divide-y divide-border">
          {items.map((image) => (
            <li key={image.id} className="flex gap-4 p-4 md:p-5">
              <ImageThumb
                image={image}
                className="h-20 w-20 shrink-0 rounded-md border border-border"
              />
              <div className="flex min-w-0 flex-col gap-1">
                <span className="text-xs text-muted">
                  {t('images.shownOn')}{' '}
                  <Link
                    to={detailRoute(image.subjectType)}
                    params={{ locale, id: image.subjectId }}
                    search={{ contentLocale: undefined }}
                    className="font-semibold"
                  >
                    {image.subjectLabel}
                  </Link>
                </span>
                {image.caption ? (
                  <span className="font-serif text-[0.9375rem] leading-snug text-text">
                    {image.caption}
                  </span>
                ) : null}
                <ImageCredit image={image} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
