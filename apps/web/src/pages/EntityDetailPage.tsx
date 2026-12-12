import { Link, useParams, useSearch } from '@tanstack/react-router';
import { CONTRIBUTIONS_ENABLED } from '../lib/features';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { approvalLevelOf, type PublicEntityKind } from '@kathapp/shared';
import {
  Banner,
  Citation,
  EmptyState,
  ImageFigure,
  PageHeader,
  Prose,
  RecognitionHistory,
  RelationRail,
  SectionRule,
  StandingBadge,
} from '../components';
import { MiracleMap } from '../components/MiracleMap';
import {
  contentLocaleFromSearch,
  resolveContentLocale,
} from '../lib/contentLocale';
import { detailRoute } from '../lib/detailRoute';
import { entityFacts } from '../lib/entityFacts';
import { ApiError, getEntityDetail } from '../lib/api';

type DetailKind = PublicEntityKind;

export function EntityDetailPage({ kind }: { kind: DetailKind }) {
  const { t, i18n } = useTranslation('entity');
  const locale = i18n.language === 'en' ? 'en' : 'de';
  const { id } = useParams({ strict: false }) as { id?: string };
  const search = useSearch({ strict: false }) as Record<string, unknown>;
  const contentLocale = resolveContentLocale(
    contentLocaleFromSearch(search),
    locale,
  );

  const query = useQuery({
    queryKey: ['entity', kind, id, contentLocale],
    enabled: Boolean(id),
    queryFn: () => getEntityDetail(kind, id!, contentLocale),
    retry: (failureCount, error) => {
      if (error instanceof ApiError && error.status === 404) return false;
      return failureCount < 2;
    },
  });

  const notFound =
    query.error instanceof ApiError && query.error.status === 404;

  const facts = query.data ? entityFacts(query.data, locale) : [];
  const sourceUrl = kind === 'source' ? (query.data?.source?.url ?? null) : null;
  const [titleImage, ...moreImages] = query.data?.images ?? [];

  return (
    <article className="flex flex-col gap-10">
      {query.isLoading && <p className="text-muted">{t('detail.loading')}</p>}

      {notFound && (
        <>
          <PageHeader title={t('detail.notFoundTitle')} />
          <EmptyState message={t('detail.notFound')} />
        </>
      )}

      {query.isError && !notFound && (
        <Banner tone="error">{t('detail.error')}</Banner>
      )}

      {query.data && (
        <>
          <PageHeader
            kicker={t(`chips.${kind}`)}
            title={query.data.label}
            byline={
              facts.length > 0 ? (
                <>
                  {facts.map((fact) => (
                    <span key={fact.labelKey} className="inline-flex flex-col gap-0.5">
                      <span className="eyebrow text-[0.65rem] text-muted">{t(fact.labelKey)}</span>
                      <span className="text-[0.9375rem] font-medium text-text">{fact.value}</span>
                    </span>
                  ))}
                </>
              ) : undefined
            }
            aside={
              kind === 'miracle' ? (
                <StandingBadge
                  variant="pill"
                  standing={query.data.recognitions?.[0]?.standing ?? null}
                  level={
                    query.data.recognitions?.[0]
                      ? approvalLevelOf(query.data.recognitions[0])
                      : null
                  }
                />
              ) : sourceUrl ? (
                <a
                  href={sourceUrl}
                  rel="noopener noreferrer"
                  target="_blank"
                  className="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2.5 text-sm font-semibold text-on-accent no-underline shadow-elev-1 hover:brightness-105"
                >
                  {t('detail.openOriginal')} <span aria-hidden="true">↗</span>
                </a>
              ) : undefined
            }
          />

          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14">
            <div className="min-w-0">
              {titleImage ? (
                <ImageFigure
                  image={titleImage}
                  priority
                  className="mb-10"
                  imgClassName="max-h-[34rem] object-contain"
                />
              ) : null}

              {kind === 'miracle' && (
                <>
                  <SectionRule label={t('standing.label')} />
                  <RecognitionHistory
                    recognitions={query.data.recognitions ?? []}
                    originalLabel={t('slots.original')}
                    sourceLink={(r) => (
                      <Link
                        to="/$locale/sources/$id"
                        params={{ locale, id: r.citation.sourceId }}
                        search={{ contentLocale }}
                      >
                        {r.citation.sourceTitle ?? r.citation.sourceId}
                      </Link>
                    )}
                  />
                  {CONTRIBUTIONS_ENABLED ? (
                    <Link
                      to="/$locale/suggest"
                      params={{ locale }}
                      search={{ kind: 'recognition', miracleId: query.data.id }}
                      className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-accent-text no-underline hover:underline"
                    >
                      {t('standing.suggest')}
                    </Link>
                  ) : null}
                </>
              )}

              <SectionRule label={t('slots.body')} />
              {query.data.body ? (
                <Prose>
                  <p>{query.data.body}</p>
                </Prose>
              ) : (
                <EmptyState message={t('slots.bodyEmpty')} />
              )}

              {moreImages.length > 0 ? (
                <>
                  <SectionRule label={t('images.section')} />
                  <div className="grid gap-6 sm:grid-cols-2">
                    {moreImages.map((image) => (
                      <ImageFigure key={image.id} image={image} variant="thumb" />
                    ))}
                  </div>
                </>
              ) : null}

              {kind === 'source' ? (
                <>
                  <SectionRule label={t('slots.citedBy')} />
                  {(query.data.citedBy ?? []).length === 0 ? (
                    <EmptyState message={t('slots.citedByEmpty')} />
                  ) : (
                    (query.data.citedBy ?? []).map((u, i) => (
                      <Citation
                        key={`${u.entityType}-${u.id}-${i}`}
                        citation={{
                          locus: u.locus,
                          excerpt: u.excerpt,
                          excerptLatin: null,
                          excerptTranslation: u.excerptTranslation,
                        }}
                        lang={query.data.source?.language}
                        translationLabel={t('standing.translation')}
                      >
                        <Link
                          to={detailRoute(u.entityType)}
                          params={{ locale, id: u.id }}
                          search={{ contentLocale }}
                        >
                          {u.label}
                          {u.viaRecognition ? ` · ${t('slots.viaRecognition')}` : ''}
                        </Link>
                      </Citation>
                    ))
                  )}
                </>
              ) : (
                <>
                  <SectionRule label={t('slots.citations')} />
                  {query.data.citations.length === 0 ? (
                    <EmptyState message={t('slots.citationsEmpty')} />
                  ) : (
                    query.data.citations.map((c) => (
                      <Citation
                        key={c.id}
                        citation={c}
                        externalUrl={c.source?.url}
                        externalLabel={t('slots.original')}
                        lang={c.source?.language}
                        translationLabel={t('standing.translation')}
                      >
                        <Link
                          to="/$locale/sources/$id"
                          params={{ locale, id: c.sourceId }}
                          search={{ contentLocale }}
                        >
                          {c.sourceTitle ?? c.sourceId}
                        </Link>
                      </Citation>
                    ))
                  )}
                </>
              )}
            </div>

            <div className="flex flex-col gap-8 lg:sticky lg:top-24 lg:self-start">
              {kind === 'miracle' && query.data.location && (
                <section className="flex flex-col gap-2.5">
                  <h2 className="eyebrow text-muted">{t('slots.location')}</h2>
                  <MiracleMap
                    className="h-64 lg:h-72"
                    quiet
                    fitMaxZoom={5}
                    label={t('slots.location')}
                    openLabel={t('miracles.open')}
                    fitToPoints
                    points={[
                      {
                        id: query.data.id,
                        label: query.data.label,
                        placeName: query.data.placeName ?? null,
                        latitude: query.data.location.latitude,
                        longitude: query.data.location.longitude,
                        precision: query.data.location.precision,
                        standing: query.data.recognitions?.[0]?.standing ?? null,
                        approvalLevel: query.data.recognitions?.[0]
                          ? approvalLevelOf(query.data.recognitions[0])
                          : null,
                        image: titleImage ?? null,
                      },
                    ]}
                  />
                  <p className="text-sm text-muted">
                    {[query.data.placeName, t(`precision.${query.data.location.precision}`)]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </section>
              )}

            {kind !== 'source' && (
            <RelationRail
              title={t('slots.relations')}
              emptyMessage={t('slots.relationsEmpty')}
              items={query.data.edges.map((edge) => ({
                edge,
                link: (
                  <Link
                    to={detailRoute(edge.relatedEntityType)}
                    params={{ locale, id: edge.relatedId }}
                    search={{ contentLocale }}
                  >
                    <span className="text-[0.65rem] uppercase tracking-label text-muted">
                      {t(`chips.${edge.relatedEntityType}`)}
                    </span>
                    <span className="font-display text-xl font-semibold leading-tight text-text">
                      {edge.label}
                    </span>
                  </Link>
                ),
              }))}
            />
            )}
            </div>
          </div>

        </>
      )}
    </article>
  );
}

export function SaintDetailPage() {
  return <EntityDetailPage kind="saint" />;
}

export function MiracleDetailPage() {
  return <EntityDetailPage kind="miracle" />;
}

export function SourceDetailPage() {
  return <EntityDetailPage kind="source" />;
}
