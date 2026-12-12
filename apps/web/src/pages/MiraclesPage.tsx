import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  APPROVAL_LEVELS,
  formatBoundingBox,
  type ApprovalLevel,
  type BoundingBox,
  type StandingFilter,
} from '@kathapp/shared';
import {
  ApprovalLevelIcon,
  ApprovedFilter,
  Banner,
  Button,
  EmptyState,
  ImageThumb,
  PageHeader,
  StandingBadge,
  StandingDot,
  IconCalendar,
  IconList,
  IconMap,
  IconPin,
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
  levelsFromParam,
  levelsToParam,
  standingsFromParam,
  standingsToParam,
} from '../lib/recognition';

export type MiraclesView = 'list' | 'map';

export interface MiraclesSearch {
  q: string | undefined;
  standing: string | undefined;
  /** Narrows `approved` (ADR 0011). */
  level: string | undefined;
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
  const level = levelsFromParam(search.level);
  // Shows the level chips as soon as "approved" is ticked, before Apply.
  const [approvedChecked, setApprovedChecked] = useState(standing.includes('approved'));
  const approvedInUrl = standing.includes('approved');
  useEffect(() => setApprovedChecked(approvedInUrl), [approvedInUrl]);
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
      level: levelsToParam(level),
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
    // Levels only mean something under "approved" (ADR 0011).
    const nextLevel = nextStanding.includes('approved')
      ? (fd.getAll('level').map(String) as ApprovalLevel[])
      : [];
    go({
      q: String(fd.get('q') ?? '').trim() || undefined,
      country: String(fd.get('country') ?? '').trim().toUpperCase() || undefined,
      standing: standingsToParam(nextStanding),
      level: levelsToParam(nextLevel),
    });
  }

  const filters = {
    q: q || undefined,
    standing,
    level: standing.includes('approved') ? level : [],
    country: country || undefined,
  };

  return (
    <section className="flex flex-col gap-8">
      <PageHeader
        kicker={t('chips.miracle')}
        title={t('miracles.title')}
        lead={t('miracles.intro')}
        aside={<ViewSwitch view={view} onChange={(v) => go({ view: v === 'map' ? 'map' : undefined })} />}
      />

      <form
        key={`${q}|${country}|${standing.join(',')}|${level.join(',')}`}
        className="card flex flex-col gap-5 p-5 md:p-6"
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
          <div className="w-full sm:w-56">
            <TextField
              label={t('miracles.country')}
              name="country"
              defaultValue={country}
              maxLength={2}
              autoComplete="off"
            />
          </div>
        </div>
        <fieldset className="flex flex-wrap gap-2">
          <legend className="eyebrow mb-2.5 text-muted">
            {t('miracles.standingFilter')}
          </legend>
          {STANDING_FILTERS.map((value) =>
            value === 'approved' ? (
              <ApprovedFilter
                key={value}
                open={approvedChecked}
                defaultChecked={standing.includes('approved')}
                onCheckedChange={setApprovedChecked}
                defaultLevels={level}
              />
            ) : (
              <label
                key={value}
                className="chip-toggle inline-flex cursor-pointer select-none items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-medium"
              >
                <input
                  type="checkbox"
                  name="standing"
                  value={value}
                  defaultChecked={standing.includes(value)}
                  className="sr-only"
                />
                <StandingDot standing={value === 'unknown' ? null : value} />
                {t(`standing.${value}`)}
              </label>
            ),
          )}
        </fieldset>
        <div className="flex flex-wrap gap-3 border-t border-border pt-5">
          <Button type="submit">{t('miracles.apply')}</Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() =>
              go({ q: undefined, country: undefined, standing: undefined, level: undefined })
            }
          >
            {t('miracles.reset')}
          </Button>
        </div>
      </form>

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

function ViewSwitch({
  view,
  onChange,
}: {
  view: MiraclesView;
  onChange: (view: MiraclesView) => void;
}) {
  const { t } = useTranslation('entity');
  return (
    <div
      role="tablist"
      aria-label={t('miracles.view')}
      className="inline-flex rounded-full border border-border-strong bg-surface p-1 shadow-elev-1"
    >
      {(['list', 'map'] as const).map((v) => {
        const Icon = v === 'list' ? IconList : IconMap;
        return (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={view === v}
            onClick={() => onChange(v)}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
              view === v ? 'bg-ink text-on-ink shadow-elev-1' : 'text-muted hover:text-text'
            }`}
          >
            <Icon className="h-4 w-4" />
            {v === 'list' ? t('miracles.viewList') : t('miracles.viewMap')}
          </button>
        );
      })}
    </div>
  );
}

type Filters = {
  q?: string;
  standing: StandingFilter[];
  level: ApprovalLevel[];
  country?: string;
};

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
        <ul className="grid gap-4 md:grid-cols-2">
          {items.map((item) => (
            <li key={item.id} className="flex">
              <Link
                to="/$locale/miracles/$id"
                params={{ locale, id: item.id }}
                search={{ contentLocale }}
                className="card card-interactive flex w-full flex-col gap-3 overflow-hidden p-6 no-underline"
              >
                {item.image ? (
                  <ImageThumb
                    image={item.image}
                    className="-mx-6 -mt-6 mb-1 aspect-[16/9] h-auto w-[calc(100%+3rem)] max-w-none border-b border-border object-[50%_30%]"
                  />
                ) : null}
                <StandingBadge
                  variant="pill"
                  standing={item.standing}
                  level={item.approvalLevel}
                  determination={item.determination}
                />
                <span className="font-display text-[1.75rem] font-semibold leading-tight text-text">
                  {item.label}
                </span>
                {item.snippet ? (
                  <span className="line-clamp-3 font-serif text-[0.9375rem] leading-relaxed text-muted">
                    {item.snippet}
                  </span>
                ) : null}
                <span className="mt-auto flex flex-wrap gap-x-5 gap-y-1 border-t border-border pt-3 text-[0.8125rem] text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <IconPin className="h-4 w-4" />
                    {[item.placeName, item.countryCode].filter(Boolean).join(', ') ||
                      t('miracles.noLocation')}
                  </span>
                  {item.approxDate ? (
                    <span className="inline-flex items-center gap-1.5">
                      <IconCalendar className="h-4 w-4" />
                      {item.approxDate}
                    </span>
                  ) : null}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {(paging.hasPrevious || paging.hasNext) && (
        <nav aria-label={t('miracles.pager')} className="flex items-center justify-center gap-4 pt-2">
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
    <div className="flex flex-col gap-4">
      {query.isError && <Banner tone="error">{t('miracles.error')}</Banner>}

      <div className="relative">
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
        className="h-[34rem] md:h-[40rem]"
      />
        <div className="card pointer-events-none absolute bottom-4 left-4 z-[500] hidden max-w-[15rem] flex-col gap-2 p-4 text-sm sm:flex">
          <span className="eyebrow text-muted">{t('standing.legend')}</span>
          {STANDING_FILTERS.map((value) => (
            <span key={value} className="inline-flex items-center gap-2">
              <StandingDot standing={value === 'unknown' ? null : value} />
              {t(`standing.${value}`)}
            </span>
          ))}
          <span className="mt-1 flex flex-col gap-1.5 border-t border-border pt-2 text-xs">
            {APPROVAL_LEVELS.map((value) => (
              <span key={value} className="inline-flex items-center gap-2">
                <span aria-hidden="true" className={`marker-swatch marker-swatch--${value}`} />
                <ApprovalLevelIcon level={value} className="h-3.5 w-3.5" />
                {t(`level.${value}`)}
              </span>
            ))}
          </span>
          <span className="mt-1 border-t border-border pt-2 text-xs leading-snug text-muted">
            {t('miracles.precisionNote')}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted sm:hidden">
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
        <ul className="card grid gap-px overflow-hidden !bg-border sm:grid-cols-2">
          {points.map((p) => (
            <li key={p.id} className="bg-surface">
              <Link
                to="/$locale/miracles/$id"
                params={{ locale, id: p.id }}
                search={{ contentLocale }}
                className="flex items-baseline gap-3 px-5 py-3.5 no-underline transition-colors hover:bg-surface-sunken"
              >
                <StandingDot standing={p.standing} />
                <span className="font-serif font-semibold text-text">{p.label}</span>
                {p.placeName ? <span className="text-sm text-muted">{p.placeName}</span> : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
