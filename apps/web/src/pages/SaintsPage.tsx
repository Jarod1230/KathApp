import type { FormEvent } from 'react';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  ArchFrame,
  Banner,
  Button,
  EmptyState,
  IconArrowRight,
  ImageThumb,
  PageHeader,
  TextField,
} from '../components';
import {
  contentLocaleFromSearch,
  resolveContentLocale,
} from '../lib/contentLocale';
import { pageState } from '../lib/pagination';
import { listSaints } from '../lib/api';

export function SaintsPage() {
  const { t, i18n } = useTranslation('entity');
  const locale = i18n.language === 'en' ? 'en' : 'de';
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as Record<string, unknown>;
  const q = typeof search.q === 'string' ? search.q : '';
  const offset = typeof search.offset === 'number' ? search.offset : 0;
  const contentLocale = resolveContentLocale(
    contentLocaleFromSearch(search),
    locale,
  );

  const query = useQuery({
    queryKey: ['saints', q, contentLocale, offset],
    queryFn: () => listSaints({ q: q || undefined, locale: contentLocale, offset }),
  });

  const go = (next: { q?: string; offset?: number }) =>
    void navigate({
      to: '/$locale/saints',
      params: { locale },
      search: { q: q || undefined, offset: undefined, contentLocale, ...next },
    });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    go({ q: String(fd.get('q') ?? '').trim() || undefined });
  }

  const items = query.data?.items ?? [];
  const paging = pageState({
    total: query.data?.total ?? 0,
    limit: query.data?.limit ?? 20,
    offset: query.data?.offset ?? offset,
  });

  return (
    <section className="flex flex-col gap-8">
      <PageHeader kicker={t('chips.saint')} title={t('saints.title')} lead={t('saints.intro')} />

      <form key={q} className="card flex flex-wrap items-end gap-3 p-5 md:p-6" onSubmit={onSubmit}>
        <div className="min-w-[14rem] flex-1">
          <TextField label={t('saints.search')} name="q" defaultValue={q} />
        </div>
        <Button type="submit">{t('search.submit')}</Button>
      </form>

      {query.isLoading && <p className="text-sm text-muted">{t('saints.loading')}</p>}
      {query.isError && <Banner tone="error">{t('saints.error')}</Banner>}
      {!query.isLoading && !query.isError && items.length === 0 && (
        <EmptyState message={t('saints.empty')} />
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
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((saint) => (
            <li key={saint.id} className="flex">
              <Link
                to="/$locale/saints/$id"
                params={{ locale, id: saint.id }}
                search={{ contentLocale }}
                className="card card-interactive group flex w-full gap-5 p-5 no-underline"
              >
                {saint.image ? (
                  // The portrait takes the place of the initial, cut to the
                  // same pointed arch so the grid keeps its rhythm.
                  <span className="relative h-[5.5rem] w-[4.4rem] shrink-0 overflow-hidden rounded-t-full border border-border-strong bg-surface-sunken p-[3px]">
                    <ImageThumb
                      image={saint.image}
                      className="h-full w-full rounded-t-full object-[50%_20%]"
                    />
                  </span>
                ) : (
                  <span className="relative flex h-[5.5rem] w-[4.4rem] shrink-0 items-center justify-center text-ornament">
                    <ArchFrame className="absolute inset-0 h-full w-full" />
                    <span
                      aria-hidden="true"
                      className="relative mt-3 font-display text-4xl font-semibold text-accent-text"
                    >
                      {initial(saint.label)}
                    </span>
                  </span>
                )}
                <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className="font-display text-2xl font-semibold leading-tight text-text">
                    {saint.label}
                  </span>
                  {saint.deathYear != null ? (
                    <span className="text-sm text-muted">
                      {t(saint.deathYearApprox ? 'saints.diedApprox' : 'saints.died', {
                        year: saint.deathYear,
                      })}
                    </span>
                  ) : null}
                  {saint.snippet ? (
                    <span className="line-clamp-2 font-serif text-sm leading-relaxed text-muted">
                      {saint.snippet}
                    </span>
                  ) : null}
                  <span className="mt-auto flex items-center justify-between gap-2 pt-2 text-[0.8125rem] font-semibold">
                    <span className={saint.miracleCount > 0 ? 'text-accent-text' : 'text-muted'}>
                      {saint.miracleCount > 0
                        ? t('saints.miracleCount', { count: saint.miracleCount })
                        : t('saints.noMiracles')}
                    </span>
                    <IconArrowRight className="h-4 w-4 text-muted transition-transform group-hover:translate-x-1" />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {(paging.hasPrevious || paging.hasNext) && (
        <nav aria-label={t('saints.pager')} className="flex items-center justify-center gap-4 pt-2">
          <Button
            variant="secondary"
            disabled={!paging.hasPrevious}
            onClick={() => go({ offset: paging.previousOffset || undefined })}
          >
            {t('search.previous')}
          </Button>
          <span className="text-sm tabular-nums text-muted">
            {t('search.page', { page: paging.page, pageCount: paging.pageCount })}
          </span>
          <Button
            variant="secondary"
            disabled={!paging.hasNext}
            onClick={() => go({ offset: paging.nextOffset || undefined })}
          >
            {t('search.next')}
          </Button>
        </nav>
      )}
    </section>
  );
}

/** First letter of a name, skipping a leading "St." or "Hl." style prefix. */
function initial(label: string): string {
  const words = label.trim().split(/\s+/);
  const word = words.find((w) => !/\.$/.test(w)) ?? words[0] ?? '';
  return word.charAt(0).toUpperCase();
}
