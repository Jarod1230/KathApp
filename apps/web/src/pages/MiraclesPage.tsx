import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  formatBoundingBox,
  type BoundingBox,
  type StandingFilter,
} from '@kathapp/shared';
import {
  Banner,
  Button,
  EmptyState,
  PageHeader,
  StandingBadge,
  StandingDot,
  TextField,
} from '../components';
import { MiracleMap } from '../components/MiracleMap';
import {
  contentLocaleFromSearch,
  resolveContentLocale,
} from '../lib/contentLocale';
import { pageState } from '../lib/pagination';
import { listMiracles, miraclePoints } from '../lib/api';
import {
  STANDING_FILTERS,
  standingsFromParam,
  standingsToParam,
} from '../lib/recognition';

export type MiraclesView = 'list' | 'map';

export interface MiraclesSearch {
  q: string | undefined;
  standing: string | undefined;
  country: string | undefined;
  offset: number | undefined;
  /** Absent means the list; the list is the default view. */
  view: 'map' | undefined;
  contentLocale: string | undefined;
}

export function MiraclesPage() {
  const { t, i18n } = useTranslation('entity');
  const locale = i18n.language === 'en' ? 'en' : 'de';
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as Record<string, unknown>;

  const q = typeof search.q === 'string' ? search.q : '';
  const country = typeof search.country === 'string' ? search.country : '';
  const standing = standingsFromParam(search.standing);
  const offset = typeof search.offset === 'number' ? search.offset : 0;
  const view: MiraclesView = search.view === 'map' ? 'map' : 'list';
  const contentLocale = resolveContentLocale(
    contentLocaleFromSearch(search),
    locale,
  );

  const go = (next: Partial<MiraclesSearch>) => {
    const merged: MiraclesSearch = {
      q: q || undefined,
      standing: standingsToParam(standing),
      country: country || undefined,
      offset: undefined,
      view: view === 'map' ? 'map' : undefined,
      contentLocale,
      ...next,
    };
    void navigate({ to: '/$locale/miracles', params: { locale }, search: merged });
  };

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const nextStanding = fd.getAll('standing').map(String) as StandingFilter[];
    go({
      q: String(fd.get('q') ?? '').trim() || undefined,
      country: String(fd.get('country') ?? '').trim().toUpperCase() || undefined,
      standing: standingsToParam(nextStanding),
    });
  }

  const filters = { q: q || undefined, standing, country: country || undefined };

  return (
    <section className="flex flex-col gap-5">
      <PageHeader title={t('miracles.title')} byline={t('miracles.intro')} />

      <form
        key={`${q}|${country}|${standing.join(',')}`}
        className="flex flex-col gap-3"
        onSubmit={onSubmit}
        aria-label={t('miracles.filters')}
      >
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[14rem] flex-1">
            <TextField
              label={t('search.q')}
              name="q"
              defaultValue={q}
              placeholder={t('search.placeholder')}
            />
          </div>
          <div className="w-56">
            <TextField
              label={t('miracles.country')}
              name="country"
              defaultValue={country}
              maxLength={2}
              autoComplete="off"
            />
          </div>
        </div>
        <fieldset className="flex flex-wrap gap-x-4 gap-y-2">
          <legend className="mb-1 text-xs uppercase tracking-label text-muted">
            {t('miracles.standingFilter')}
          </legend>
          {STANDING_FILTERS.map((value) => (
            <label key={value} className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="standing"
                value={value}
                defaultChecked={standing.includes(value)}
              />
              <StandingDot standing={value === 'unknown' ? null : value} />
              {t(`standing.${value}`)}
            </label>
          ))}
        </fieldset>
        <div className="flex flex-wrap gap-3">
          <Button type="submit">{t('miracles.apply')}</Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => go({ q: undefined, country: undefined, standing: undefined })}
          >
            {t('miracles.reset')}
          </Button>
        </div>
      </form>

      <div role="tablist" aria-label={t('miracles.view')} className="flex gap-2 border-b border-border">
        {(['list', 'map'] as const).map((v) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={view === v}
            onClick={() => go({ view: v === 'map' ? 'map' : undefined })}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${
              view === v
                ? 'border-accent text-text'
                : 'border-transparent text-muted hover:text-text'
            }`}
          >
            {v === 'list' ? t('miracles.viewList') : t('miracles.viewMap')}
          </button>
        ))}
      </div>

      {view === 'list' ? (
        <MiracleList
          filters={filters}
          offset={offset}
          locale={locale}
          contentLocale={contentLocale}
          onOffset={(next) => go({ offset: next || undefined })}
        />
      ) : (
        <MiracleMapView filters={filters} locale={locale} contentLocale={contentLocale} />
      )}
    </section>
  );
}

type Filters = { q?: string; standing: StandingFilter[]; country?: string };

function MiracleList({
  filters,
  offset,
  locale,
  contentLocale,
  onOffset,
}: {
  filters: Filters;
  offset: number;
  locale: string;
  contentLocale: string;
  onOffset: (offset: number) => void;
}) {
  const { t } = useTranslation('entity');
  const query = useQuery({
    queryKey: ['miracles', filters, contentLocale, offset],
    queryFn: () => listMiracles({ ...filters, locale: contentLocale, offset }),
  });

  const items = query.data?.items ?? [];
  const paging = pageState({
    total: query.data?.total ?? 0,
    limit: query.data?.limit ?? 20,
    offset: query.data?.offset ?? offset,
  });

  return (
    <>
      {query.isLoading && <p className="text-sm text-muted">{t('miracles.loading')}</p>}
      {query.isError && <Banner tone="error">{t('miracles.error')}</Banner>}
      {!query.isLoading && !query.isError && items.length === 0 && (
        <EmptyState message={t('miracles.empty')} />
      )}

      {!query.isLoading && (query.data?.total ?? 0) > 0 && (
        <p className="text-sm text-muted" role="status">
          {t('search.range', {
            first: paging.firstShown,
            last: paging.lastShown,
            total: query.data?.total ?? 0,
          })}
        </p>
      )}

      {items.length > 0 && (
        <ul className="flex flex-col">
          {items.map((item) => (
            <li key={item.id}>
              <Link
                to="/$locale/miracles/$id"
                params={{ locale, id: item.id }}
                search={{ contentLocale }}
                className="flex flex-col gap-1 border-b border-border py-5 no-underline"
              >
                <span className="font-serif text-xl leading-tight text-text">
                  {item.label}
                </span>
                <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                  <StandingBadge standing={item.standing} determination={item.determination} />
                  <span>
                    {[item.placeName, item.countryCode].filter(Boolean).join(', ') ||
                      t('miracles.noLocation')}
                  </span>
                  {item.approxDate ? <span>{item.approxDate}</span> : null}
                </span>
                {item.snippet ? (
                  <span className="max-w-measure font-serif text-sm leading-prose text-muted">
                    {item.snippet}
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {(paging.hasPrevious || paging.hasNext) && (
        <nav aria-label={t('miracles.pager')} className="flex items-center gap-3">
          <Button
            variant="secondary"
            disabled={!paging.hasPrevious}
            onClick={() => onOffset(paging.previousOffset)}
          >
            {t('search.previous')}
          </Button>
          <span className="text-sm tabular-nums text-muted">
            {t('search.page', { page: paging.page, pageCount: paging.pageCount })}
          </span>
          <Button
            variant="secondary"
            disabled={!paging.hasNext}
            onClick={() => onOffset(paging.nextOffset)}
          >
            {t('search.next')}
          </Button>
        </nav>
      )}
    </>
  );
}

function MiracleMapView({
  filters,
  locale,
  contentLocale,
}: {
  filters: Filters;
  locale: string;
  contentLocale: string;
}) {
  const { t } = useTranslation('entity');
  const navigate = useNavigate();
  const [box, setBox] = useState<BoundingBox | null>(null);
  const bbox = box ? formatBoundingBox(box) : undefined;

  const query = useQuery({
    queryKey: ['miracle-points', filters, contentLocale, bbox],
    queryFn: () => miraclePoints({ ...filters, locale: contentLocale, bbox }),
    placeholderData: keepPreviousData,
  });
  const points = useMemo(() => query.data?.items ?? [], [query.data]);

  return (
    <div className="flex flex-col gap-3">
      {query.isError && <Banner tone="error">{t('miracles.error')}</Banner>}

      <MiracleMap
        points={points}
        label={t('miracles.mapLabel')}
        openLabel={t('miracles.open')}
        fitToPoints
        onBoundsChange={setBox}
        onSelect={(id) =>
          void navigate({
            to: '/$locale/miracles/$id',
            params: { locale, id },
            search: { contentLocale },
          })
        }
        className="h-[32rem]"
      />

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
        <span className="text-xs uppercase tracking-label">{t('standing.legend')}</span>
        {STANDING_FILTERS.map((value) => (
          <span key={value} className="inline-flex items-center gap-1.5">
            <StandingDot standing={value === 'unknown' ? null : value} />
            {t(`standing.${value}`)}
          </span>
        ))}
        <span>{t('miracles.precisionNote')}</span>
      </div>

      {query.data && (
        <p className="text-sm text-muted" role="status">
          {query.data.truncated
            ? t('miracles.mapTruncated', {
                shown: query.data.items.length,
                total: query.data.total,
              })
            : t('miracles.mapCount', { count: query.data.total })}
        </p>
      )}

      {query.data && points.length === 0 && <EmptyState message={t('miracles.mapEmpty')} />}

      {/* The same points as a list: markers are not reachable by keyboard. */}
      {points.length > 0 && (
        <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
          {points.map((p) => (
            <li key={p.id} className="flex items-baseline gap-2 text-sm">
              <StandingDot standing={p.standing} />
              <Link
                to="/$locale/miracles/$id"
                params={{ locale, id: p.id }}
                search={{ contentLocale }}
              >
                {p.label}
              </Link>
              {p.placeName ? <span className="text-muted">· {p.placeName}</span> : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
