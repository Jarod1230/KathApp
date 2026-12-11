import type { FormEvent } from 'react';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Banner, Button, EmptyState, PageHeader, TextField } from '../components';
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
    <section className="flex flex-col gap-5">
      <PageHeader title={t('saints.title')} byline={t('saints.intro')} />

      <form key={q} className="flex flex-wrap items-end gap-3" onSubmit={onSubmit}>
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
        <ul className="flex flex-col">
          {items.map((saint) => (
            <li key={saint.id}>
              <Link
                to="/$locale/saints/$id"
                params={{ locale, id: saint.id }}
                search={{ contentLocale }}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-4 border-b border-border py-4 no-underline"
              >
                <span>
                  <span className="block font-serif text-xl leading-tight text-text">
                    {saint.label}
                  </span>
                  {saint.snippet ? (
                    <span className="mt-1 block max-w-measure font-serif text-sm leading-prose text-muted">
                      {saint.snippet}
                    </span>
                  ) : null}
                </span>
                <span className="whitespace-nowrap text-sm text-muted">
                  {saint.deathYear != null
                    ? `${t(saint.deathYearApprox ? 'saints.diedApprox' : 'saints.died', {
                        year: saint.deathYear,
                      })} · `
                    : ''}
                  {saint.miracleCount > 0
                    ? t('saints.miracleCount', { count: saint.miracleCount })
                    : t('saints.noMiracles')}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {(paging.hasPrevious || paging.hasNext) && (
        <nav aria-label={t('saints.pager')} className="flex items-center gap-3">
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
