import type { ReactNode } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Fleuron,
  IconArrowRight,
  IconBook,
  IconHalo,
  IconMap,
  IconQuill,
  IconSearch,
  IconSeal,
  RoseWindow,
  StandingDot,
} from '../components';
import { MiracleMap } from '../components/MiracleMap';
import { miraclePoints } from '../lib/api';
import { STANDING_FILTERS } from '../lib/recognition';

const MAP_SEARCH = {
  q: undefined,
  standing: undefined,
  country: undefined,
  offset: undefined,
  view: 'map' as const,
  contentLocale: undefined,
};

export function HomePage() {
  const { t, i18n } = useTranslation('common');
  const locale = i18n.language === 'en' ? 'en' : 'de';

  return (
    <div className="flex flex-col">
      <Hero locale={locale} />

      <section className="mx-auto w-full max-w-6xl px-5 py-16 md:px-8 md:py-20">
        <SectionHeading>{t('home.pathsTitle')}</SectionHeading>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          <PathCard
            icon={<IconMap className="h-6 w-6" />}
            title={t('home.paths.map.title')}
            text={t('home.paths.map.text')}
            link={(cls, children) => (
              <Link to="/$locale/miracles" params={{ locale }} search={MAP_SEARCH} className={cls}>
                {children}
              </Link>
            )}
          />
          <PathCard
            icon={<IconHalo className="h-6 w-6" />}
            title={t('home.paths.saints.title')}
            text={t('home.paths.saints.text')}
            link={(cls, children) => (
              <Link
                to="/$locale/saints"
                params={{ locale }}
                search={{ q: undefined, offset: undefined, contentLocale: undefined }}
                className={cls}
              >
                {children}
              </Link>
            )}
          />
          <PathCard
            icon={<IconSearch className="h-6 w-6" />}
            title={t('home.paths.search.title')}
            text={t('home.paths.search.text')}
            link={(cls, children) => (
              <Link
                to="/$locale/search"
                params={{ locale }}
                search={{ q: undefined, type: undefined, offset: undefined, contentLocale: undefined }}
                className={cls}
              >
                {children}
              </Link>
            )}
          />
        </div>
      </section>

      <MapTeaser locale={locale} />

      <section className="mx-auto w-full max-w-6xl px-5 py-16 md:px-8 md:py-20">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.3fr] lg:gap-16">
          <div className="flex flex-col gap-4">
            <SectionHeading>{t('home.standingTitle')}</SectionHeading>
            <p className="max-w-md font-serif text-lg leading-snug text-muted">
              {t('home.standingText')}
            </p>
          </div>
          <ul className="card divide-y divide-border overflow-hidden">
            {STANDING_FILTERS.map((value) => (
              <li key={value} className="flex items-start gap-4 px-5 py-4">
                <span className="mt-2">
                  <StandingDot standing={value === 'unknown' ? null : value} />
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="font-semibold">{t(`standing.${value}`, { ns: 'entity' })}</span>
                  <span className="text-sm text-muted">{t(`home.standingExplain.${value}`)}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="border-y border-border bg-surface">
        <div className="mx-auto w-full max-w-6xl px-5 py-16 md:px-8">
          <SectionHeading>{t('home.principlesTitle')}</SectionHeading>
          <div className="mt-8 grid gap-10 md:grid-cols-3">
            <Principle
              icon={<IconBook className="h-6 w-6" />}
              title={t('home.principles.sources.title')}
              text={t('home.principles.sources.text')}
            />
            <Principle
              icon={<IconSeal className="h-6 w-6" />}
              title={t('home.principles.review.title')}
              text={t('home.principles.review.text')}
            />
            <Principle
              icon={<IconQuill className="h-6 w-6" />}
              title={t('home.principles.open.title')}
              text={t('home.principles.open.text')}
            />
          </div>
        </div>
      </section>
    </div>
  );
}

function Hero({ locale }: { locale: string }) {
  const { t } = useTranslation('common');
  return (
    <section className="ink-band relative overflow-hidden">
      <RoseWindow className="pointer-events-none absolute -right-40 top-1/2 h-[46rem] w-[46rem] -translate-y-1/2 text-ink-accent opacity-[0.22] md:-right-24 lg:right-0" />
      <div className="relative mx-auto flex max-w-6xl flex-col gap-7 px-5 py-20 md:px-8 md:py-28 lg:py-32">
        <p className="eyebrow flex items-center gap-3 text-ink-accent">
          <span aria-hidden="true" className="h-px w-10 bg-ink-accent" />
          {t('home.eyebrow')}
        </p>
        <h1 className="max-w-3xl text-balance font-display text-hero font-medium leading-[1.02] tracking-[-0.015em] text-on-ink">
          {t('home.title')}
        </h1>
        <p className="max-w-xl font-serif text-lg leading-relaxed text-on-ink-muted md:text-xl">
          {t('home.blurb')}
        </p>
        <div className="mt-2 flex flex-wrap gap-3">
          <Link
            to="/$locale/miracles"
            params={{ locale }}
            search={MAP_SEARCH}
            className="inline-flex items-center gap-2 rounded-md bg-accent px-5 py-3 text-sm font-semibold text-on-accent no-underline shadow-elev-2 transition-[filter] hover:brightness-110"
          >
            <IconMap className="h-4 w-4" />
            {t('home.ctaMap')}
          </Link>
          <Link
            to="/$locale/saints"
            params={{ locale }}
            search={{ q: undefined, offset: undefined, contentLocale: undefined }}
            className="inline-flex items-center gap-2 rounded-md border border-on-ink/30 px-5 py-3 text-sm font-semibold text-on-ink no-underline transition-colors hover:border-on-ink/60 hover:bg-on-ink/5"
          >
            {t('home.ctaSaints')}
          </Link>
        </div>
        <p className="text-sm text-on-ink-muted">{t('home.localeNote')}</p>
      </div>
    </section>
  );
}

function SectionHeading({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <Fleuron className="h-3 w-24 text-ornament" />
      <h2 className="text-balance font-display text-4xl font-medium leading-tight">{children}</h2>
    </div>
  );
}

function PathCard({
  icon,
  title,
  text,
  link,
}: {
  icon: ReactNode;
  title: string;
  text: string;
  link: (className: string, children: ReactNode) => ReactNode;
}) {
  return link(
    'card card-interactive group flex flex-col gap-4 p-6 no-underline',
    <>
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-accent/40 bg-accent/10 text-accent-text">
        {icon}
      </span>
      <span className="font-display text-2xl font-semibold leading-tight text-text">{title}</span>
      <span className="flex-1 text-[0.9375rem] leading-relaxed text-muted">{text}</span>
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent-text">
        <IconArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
      </span>
    </>,
  );
}

function Principle({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <div className="flex flex-col gap-3">
      <span className="text-accent-text">{icon}</span>
      <h3 className="font-display text-2xl font-semibold leading-tight">{title}</h3>
      <p className="max-w-sm text-[0.9375rem] leading-relaxed text-muted">{text}</p>
    </div>
  );
}

function MapTeaser({ locale }: { locale: string }) {
  const { t } = useTranslation('common');
  const te = useTranslation('entity').t;
  const navigate = useNavigate();
  const query = useQuery({
    queryKey: ['miracle-points', 'home', locale],
    queryFn: () => miraclePoints({ standing: [], locale }),
  });
  const points = query.data?.items ?? [];

  return (
    <section className="border-y border-border bg-surface-sunken/60">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-16 md:px-8 lg:grid-cols-[1fr_2fr] lg:items-center">
        <div className="flex flex-col gap-4">
          <SectionHeading>{t('home.mapTitle')}</SectionHeading>
          <p className="max-w-sm font-serif text-lg leading-snug text-muted">{t('home.mapText')}</p>
          <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted">
            {STANDING_FILTERS.map((value) => (
              <li key={value} className="inline-flex items-center gap-1.5">
                <StandingDot standing={value === 'unknown' ? null : value} />
                {te(`standing.${value}`)}
              </li>
            ))}
          </ul>
          <Link
            to="/$locale/miracles"
            params={{ locale }}
            search={MAP_SEARCH}
            className="mt-2 inline-flex w-fit items-center gap-2 rounded-md border border-border-strong bg-surface px-4 py-2.5 text-sm font-semibold text-text no-underline transition-colors hover:border-accent"
          >
            {t('home.mapOpen')}
            <IconArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <MiracleMap
          points={points}
          label={te('miracles.mapLabel')}
          openLabel={te('miracles.open')}
          quiet
          className="h-[22rem] md:h-[26rem]"
          onSelect={(id) =>
            void navigate({
              to: '/$locale/miracles/$id',
              params: { locale, id },
              search: { contentLocale: undefined },
            })
          }
        />
      </div>
    </section>
  );
}
