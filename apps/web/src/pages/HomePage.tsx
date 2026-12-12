import { useMemo, useState, type FormEvent } from 'react';
import { LegalLinks } from '../components/LegalLinks';
import { Link, useNavigate } from '@tanstack/react-router';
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
  IconClose,
  IconList,
  IconSearch,
  ImageThumb,
  StandingDot,
} from '../components';
import { MiracleMap } from '../components/MiracleMap';
import { miraclePoints } from '../lib/api';
import { STANDING_FILTERS, levelsToParam } from '../lib/recognition';

/**
 * The start page is the map: full screen under the header, with a search and
 * standing filter floating on top and the entries in view beside it. The
 * same entries as a list stay reachable by keyboard, which markers are not.
 */
export function HomePage() {
  const { t, i18n } = useTranslation('common');
  const te = useTranslation('entity').t;
  const locale = i18n.language === 'en' ? 'en' : 'de';
  const navigate = useNavigate();

  const [q, setQ] = useState('');
  const [standing, setStanding] = useState<StandingFilter[]>([]);
  const [level, setLevel] = useState<ApprovalLevel[]>([]);
  // Levels narrow "approved" only; without it they would filter nothing.
  const activeLevel = standing.includes('approved') ? level : [];
  const [box, setBox] = useState<BoundingBox | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const bbox = box ? formatBoundingBox(box) : undefined;

  const query = useQuery({
    queryKey: ['miracle-points', 'home', q, standing, activeLevel, locale, bbox],
    queryFn: () =>
      miraclePoints({ q: q || undefined, standing, level: activeLevel, locale, bbox }),
    placeholderData: keepPreviousData,
  });
  const points = useMemo(() => query.data?.items ?? [], [query.data]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setQ(String(new FormData(e.currentTarget).get('q') ?? '').trim());
  }

  function toggle(value: StandingFilter) {
    setStanding((current) =>
      current.includes(value) ? current.filter((v) => v !== value) : [...current, value],
    );
    if (value === 'approved') setLevel([]);
  }

  function toggleLevel(value: ApprovalLevel) {
    setLevel((current) =>
      current.includes(value) ? current.filter((v) => v !== value) : [...current, value],
    );
  }

  const open = (id: string) =>
    void navigate({
      to: '/$locale/miracles/$id',
      params: { locale, id },
      search: { contentLocale: undefined },
    });

  const list = (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-baseline justify-between gap-3 border-b border-border bg-surface-sunken/50 py-3 pl-5 pr-14 lg:pr-5">
        <h2 className="eyebrow text-muted">{t('home.inView')}</h2>
        <span className="text-sm font-medium tabular-nums text-text" role="status">
          {query.data
            ? query.data.truncated
              ? te('miracles.mapTruncated', {
                  shown: query.data.items.length,
                  total: query.data.total,
                })
              : te('miracles.mapCount', { count: query.data.total })
            : t('home.loading')}
        </span>
      </div>
      {query.data && points.length === 0 ? (
        <p className="px-5 py-6 font-serif italic text-muted">{te('miracles.mapEmpty')}</p>
      ) : (
        <ul className="min-h-0 flex-1 divide-y divide-border overflow-y-auto">
          {points.map((p) => (
            <li key={p.id}>
              <Link
                to="/$locale/miracles/$id"
                params={{ locale, id: p.id }}
                search={{ contentLocale: undefined }}
                className="flex items-start gap-3 px-5 py-3.5 no-underline transition-colors hover:bg-surface-sunken"
              >
                <span className="mt-2">
                  <StandingDot standing={p.standing} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-serif font-semibold leading-snug text-text">{p.label}</span>
                  <span className="text-[0.8125rem] text-muted">
                    {te(`standing.${p.standing ?? 'unknown'}`)}
                    {p.approvalLevel ? (
                      <>
                        {' · '}
                        <ApprovalLevelIcon
                          level={p.approvalLevel}
                          className="-mt-0.5 mr-1 inline h-3.5 w-3.5"
                        />
                        {te(`level.${p.approvalLevel}`)}
                      </>
                    ) : null}
                    {p.placeName ? ` · ${p.placeName}` : ''}
                  </span>
                </span>
                {p.image ? (
                  <ImageThumb
                    image={p.image}
                    className="h-12 w-12 shrink-0 rounded-md border border-border"
                  />
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="border-t border-border px-5 py-3 text-sm">
        <Link
          to="/$locale/miracles"
          params={{ locale }}
          search={{
            q: q || undefined,
            standing: standing.length ? standing.join(',') : undefined,
            level: levelsToParam(activeLevel),
            country: undefined,
            offset: undefined,
            view: undefined,
            contentLocale: undefined,
          }}
          className="font-semibold text-accent-text no-underline hover:underline"
        >
          {t('home.allFilters')} →
        </Link>
      </div>
    </div>
  );

  return (
    <div className="relative h-[calc(100dvh-4rem)] min-h-[28rem] w-full overflow-hidden">
      <h1 className="sr-only">{t('home.title')}</h1>

      <MiracleMap
        points={points}
        label={te('miracles.mapLabel')}
        openLabel={te('miracles.open')}
        frameless
        onBoundsChange={setBox}
        onSelect={open}
        className="absolute inset-0 h-full w-full"
      />

      {/* Impressum and Datenschutz: the map page has no footer. Phones get
          them from the menu; the bottom edge there belongs to the list button. */}
      <LegalLinks
        locale={locale}
        className="absolute bottom-1 left-1 z-[550] hidden gap-3 rounded bg-surface/85 px-2 py-0.5 text-xs backdrop-blur md:flex lg:left-[25.5rem] [&_a:hover]:text-text [&_a]:text-muted [&_a]:no-underline"
      />

      {/* Top bar: search and standing filter. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[500] p-3 md:p-4">
        <div className="pointer-events-auto flex flex-col gap-2.5 lg:ml-[25rem]">
          <form
            onSubmit={onSubmit}
            role="search"
            className="flex items-center gap-2 rounded-full border border-border bg-surface/95 py-1.5 pl-4 pr-1.5 shadow-elev-2 backdrop-blur md:max-w-xl"
          >
            <IconSearch className="h-5 w-5 shrink-0 text-muted" />
            <label htmlFor="home-q" className="sr-only">
              {t('home.searchLabel')}
            </label>
            <input
              id="home-q"
              name="q"
              defaultValue={q}
              placeholder={t('home.searchPlaceholder')}
              className="min-w-0 flex-1 bg-transparent py-1.5 text-[0.9375rem] text-text placeholder:text-muted focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-on-accent transition-[filter] hover:brightness-105"
            >
              {te('search.submit')}
            </button>
          </form>
          <fieldset className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
            <legend className="sr-only">{t('home.filterLabel')}</legend>
            {STANDING_FILTERS.map((value) =>
              value === 'approved' ? (
                <ApprovedFilter
                  key={value}
                  floating
                  open={standing.includes('approved')}
                  checked={standing.includes('approved')}
                  onCheckedChange={() => toggle('approved')}
                  levels={level}
                  onToggleLevel={toggleLevel}
                />
              ) : (
              <label
                key={value}
                className="chip-toggle inline-flex shrink-0 cursor-pointer select-none items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-medium shadow-elev-1"
              >
                <input
                  type="checkbox"
                  checked={standing.includes(value)}
                  onChange={() => toggle(value)}
                  className="sr-only"
                />
                <StandingDot standing={value === 'unknown' ? null : value} />
                {te(`standing.${value}`)}
              </label>
              ),
            )}
            {standing.length > 0 || q ? (
              <button
                type="button"
                onClick={() => {
                  setStanding([]);
                  setLevel([]);
                  setQ('');
                }}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-muted hover:text-text"
              >
                <IconClose className="h-4 w-4" />
                {t('home.clear')}
              </button>
            ) : null}
          </fieldset>
        </div>
      </div>

      {/* What the approved markers mean, while "Anerkannt" is open. */}
      {standing.includes('approved') ? (
        <LevelLegend className="absolute bottom-24 left-3 z-[500] lg:bottom-5 lg:left-auto lg:right-16" />
      ) : null}

      {/* Side panel on wide screens. */}
      <aside className="card absolute bottom-4 left-4 top-4 z-[500] hidden w-[23rem] flex-col overflow-hidden !rounded-xl !shadow-elev-2 lg:flex">
        <div className="border-b border-border bg-surface px-5 pb-4 pt-5">
          <p className="eyebrow text-accent-text">{te('chips.miracle')}</p>
          <p className="mt-1 font-display text-3xl font-semibold leading-tight">{t('home.title')}</p>
          <p className="mt-2 text-sm leading-relaxed text-muted">{t('home.intro')}</p>
        </div>
        {list}
      </aside>

      {/* Bottom sheet on small screens. */}
      <div className="absolute inset-x-0 bottom-0 z-[600] lg:hidden">
        {listOpen ? (
          <div
            id="home-list"
            className="flex max-h-[62dvh] flex-col rounded-t-xl border-t border-border bg-surface shadow-elev-2"
          >
            {list}
          </div>
        ) : null}
        <div className={`flex justify-center p-4 ${listOpen ? 'hidden' : ''}`}>
          <button
            type="button"
            aria-expanded={listOpen}
            aria-controls="home-list"
            onClick={() => setListOpen(true)}
            className="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-3 text-sm font-semibold text-on-accent shadow-elev-2"
          >
            <IconList className="h-4 w-4" />
            {t('home.showList')}
            {query.data ? <span className="tabular-nums">({query.data.total})</span> : null}
          </button>
        </div>
        {listOpen ? (
          <button
            type="button"
            onClick={() => setListOpen(false)}
            aria-label={t('home.hideList')}
            className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-surface-sunken"
          >
            <IconClose className="h-5 w-5" />
          </button>
        ) : null}
      </div>
    </div>
  );
}

function LevelLegend({ className }: { className?: string }) {
  const { t } = useTranslation('entity');
  return (
    <div
      data-testid="level-legend"
      className={`flex flex-row gap-3 rounded-full border border-border bg-surface/95 px-3.5 py-2 text-xs text-muted shadow-elev-2 backdrop-blur lg:flex-col lg:gap-1.5 lg:rounded-lg lg:py-2.5 ${className ?? ''}`}
    >
      <span className="eyebrow hidden text-[0.65rem] lg:block">{t('level.filterLabel')}</span>
      {APPROVAL_LEVELS.map((value) => (
        <span key={value} className="inline-flex items-center gap-2">
          <span aria-hidden="true" className={`marker-swatch marker-swatch--${value}`} />
          <span className="text-text lg:hidden">{t(`level.short_${value}`)}</span>
          <span className="hidden text-text lg:inline">{t(`level.${value}`)}</span>
        </span>
      ))}
    </div>
  );
}
