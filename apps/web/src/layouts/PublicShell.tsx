import { useState, type ReactNode } from 'react';
import { Link, Outlet, useRouterState } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../lib/auth';
import { ThemeToggle } from '../components/ThemeToggle';
import { Emblem, IconClose, IconMenu } from '../components/Ornament';
import { CONTRIBUTIONS_ENABLED } from '../lib/features';
import { LegalLinks } from '../components/LegalLinks';

const NAV_LINK =
  'relative rounded-md px-3 py-2 text-[0.9375rem] font-medium text-muted no-underline transition-colors hover:text-text';
const NAV_ACTIVE =
  'text-text after:absolute after:inset-x-3 after:-bottom-[0.95rem] after:h-0.5 after:rounded-full after:bg-accent';

function useNavItems(locale: string) {
  const { t } = useTranslation('common');
  const items = [
    {
      key: 'home',
      node: (cls: string, active: string, onClick?: () => void) => (
        <Link
          to="/$locale"
          params={{ locale }}
          activeOptions={{ exact: true }}
          className={cls}
          activeProps={{ className: active }}
          onClick={onClick}
        >
          {t('nav.home')}
        </Link>
      ),
    },
    {
      key: 'miracles',
      node: (cls: string, active: string, onClick?: () => void) => (
        <Link
          to="/$locale/miracles"
          params={{ locale }}
          search={{
            q: undefined,
            standing: undefined,
            level: undefined,
            country: undefined,
            offset: undefined,
            view: undefined,
            contentLocale: undefined,
          }}
          activeOptions={{ includeSearch: false }}
          className={cls}
          activeProps={{ className: active }}
          onClick={onClick}
        >
          {t('nav.miracles')}
        </Link>
      ),
    },
    {
      key: 'saints',
      node: (cls: string, active: string, onClick?: () => void) => (
        <Link
          to="/$locale/saints"
          params={{ locale }}
          search={{ q: undefined, offset: undefined, contentLocale: undefined }}
          activeOptions={{ includeSearch: false }}
          className={cls}
          activeProps={{ className: active }}
          onClick={onClick}
        >
          {t('nav.saints')}
        </Link>
      ),
    },
    {
      key: 'search',
      node: (cls: string, active: string, onClick?: () => void) => (
        <Link
          to="/$locale/search"
          params={{ locale }}
          search={{ q: undefined, type: undefined, offset: undefined, contentLocale: undefined }}
          activeOptions={{ includeSearch: false }}
          className={cls}
          activeProps={{ className: active }}
          onClick={onClick}
        >
          {t('nav.search')}
        </Link>
      ),
    },
    {
      key: 'suggest',
      node: (cls: string, active: string, onClick?: () => void) => (
        <Link
          to="/$locale/suggest"
          params={{ locale }}
          activeOptions={{ includeSearch: false }}
          className={cls}
          activeProps={{ className: active }}
          onClick={onClick}
        >
          {t('nav.suggest')}
        </Link>
      ),
    },
  ];
  return CONTRIBUTIONS_ENABLED ? items : items.filter((item) => item.key !== 'suggest');
}

function Wordmark({ locale, tone = 'default' }: { locale: string; tone?: 'default' | 'ink' }) {
  const { t } = useTranslation('common');
  return (
    <Link
      to="/$locale"
      params={{ locale }}
      className={`group inline-flex items-center gap-2.5 no-underline ${
        tone === 'ink' ? 'text-on-ink' : 'text-text'
      }`}
    >
      <Emblem
        className={`h-8 w-8 transition-transform duration-500 group-hover:rotate-45 ${
          tone === 'ink' ? 'text-ink-accent' : 'text-ornament'
        }`}
      />
      <span className="font-display text-[1.65rem] font-semibold leading-none tracking-[0.01em]">
        {t('appName')}
      </span>
    </Link>
  );
}

export function PublicShell() {
  const { t, i18n } = useTranslation('common');
  const locale = i18n.language === 'en' ? 'en' : 'de';
  const { user, ready } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const items = useNavItems(locale);
  // The home page is the full-screen map without a footer; every other page
  // gets the standard content column.
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isHome = /^\/(de|en)\/?$/.test(pathname);

  return (
    <div className="flex min-h-screen flex-col bg-bg text-text">
      <header className="sticky top-0 z-40 border-b border-border bg-bg/85 backdrop-blur-md supports-[backdrop-filter]:bg-bg/75">
        <div
          className={`mx-auto flex h-16 items-center gap-6 px-5 md:px-8 ${
            isHome ? 'max-w-none' : 'max-w-6xl'
          }`}
        >
          <Wordmark locale={locale} />
          <nav className="hidden items-center gap-1 md:flex" aria-label={t('nav.main')}>
            {items.map((item) => (
              <span key={item.key}>{item.node(NAV_LINK, NAV_ACTIVE)}</span>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-xs text-muted">
            <ThemeToggle className="hidden sm:inline-flex" />
            {ready && user ? (
              <span className="hidden max-w-[14rem] truncate lg:inline">
                {user.email} · {user.role}
              </span>
            ) : ready && CONTRIBUTIONS_ENABLED ? (
              <Link
                to="/$locale/suggest"
                params={{ locale }}
                className="hidden rounded-full border border-border-strong px-3.5 py-1.5 text-xs font-semibold text-text no-underline transition-colors hover:border-accent sm:inline-flex"
              >
                {t('auth.login')}
              </Link>
            ) : null}
            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-md text-text hover:bg-surface-sunken md:hidden"
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              aria-label={menuOpen ? t('menu.close') : t('menu.open')}
              onClick={() => setMenuOpen((v) => !v)}
            >
              {menuOpen ? <IconClose /> : <IconMenu />}
            </button>
          </div>
        </div>
        {menuOpen ? (
          <div id="mobile-menu" className="border-t border-border bg-surface md:hidden">
            <nav
              className="mx-auto flex max-w-6xl flex-col px-3 py-3"
              aria-label={t('nav.main')}
            >
              {items.map((item) => (
                <span key={item.key}>
                  {item.node(
                    'block rounded-md px-3 py-3 font-display text-2xl font-medium text-text no-underline hover:bg-surface-sunken',
                    'bg-surface-sunken text-accent-text',
                    () => setMenuOpen(false),
                  )}
                </span>
              ))}
              <div className="mt-3 flex items-center gap-3 border-t border-border px-3 pt-4">
                <ThemeToggle />
                {ready && !user && CONTRIBUTIONS_ENABLED ? (
                  <Link
                    to="/$locale/suggest"
                    params={{ locale }}
                    onClick={() => setMenuOpen(false)}
                    className="rounded-full border border-border-strong px-3.5 py-1.5 text-xs font-semibold text-text no-underline"
                  >
                    {t('auth.login')}
                  </Link>
                ) : null}
              </div>
              <LegalLinks
                locale={locale}
                className="mt-3 flex gap-4 px-3 pb-1 text-sm text-muted [&_a]:text-muted [&_a]:no-underline"
                onNavigate={() => setMenuOpen(false)}
              />
            </nav>
          </div>
        ) : null}
      </header>

      <main className={isHome ? 'flex-1' : 'mx-auto w-full max-w-6xl flex-1 px-5 py-8 md:px-8 md:py-12'}>
        <Outlet />
      </main>

      {isHome ? null : <SiteFooter locale={locale} />}
    </div>
  );
}

function FooterLinks({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <h2 className="eyebrow text-ink-accent">{title}</h2>
      <ul className="flex flex-col gap-2 text-sm text-on-ink-muted [&_a:hover]:text-on-ink [&_a]:no-underline">
        {children}
      </ul>
    </div>
  );
}

function SiteFooter({ locale }: { locale: string }) {
  const { t } = useTranslation('common');
  return (
    <footer className="ink-band mt-16">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-[1.4fr_1fr_1fr] md:px-8">
        <div className="flex flex-col gap-4">
          <Wordmark locale={locale} tone="ink" />
          <p className="max-w-sm font-serif text-base leading-snug text-on-ink-muted">
            {t('footer.tagline')}
          </p>
        </div>
        <FooterLinks title={t('footer.explore')}>
          <li>
            <Link
              to="/$locale/miracles"
              params={{ locale }}
              search={{
                q: undefined,
                standing: undefined,
                level: undefined,
                country: undefined,
                offset: undefined,
                view: 'map',
                contentLocale: undefined,
              }}
            >
              {t('home.ctaMap')}
            </Link>
          </li>
          <li>
            <Link
              to="/$locale/saints"
              params={{ locale }}
              search={{ q: undefined, offset: undefined, contentLocale: undefined }}
            >
              {t('home.ctaSaints')}
            </Link>
          </li>
          <li>
            <Link
              to="/$locale/search"
              params={{ locale }}
              search={{ q: undefined, type: undefined, offset: undefined, contentLocale: undefined }}
            >
              {t('nav.search')}
            </Link>
          </li>
        </FooterLinks>
        {CONTRIBUTIONS_ENABLED ? (
          <FooterLinks title={t('footer.contribute')}>
            <li>
              <Link to="/$locale/suggest" params={{ locale }}>
                {t('nav.suggest')}
              </Link>
            </li>
            <li>
              <Link to="/admin/$locale" params={{ locale }}>
                {t('nav.admin')}
              </Link>
            </li>
          </FooterLinks>
        ) : null}
      </div>
      <div className="border-t border-ink-border">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-5 py-5 text-xs text-on-ink-muted md:px-8">
          <span>{t('footer.license')}</span>
          <span className="flex flex-wrap gap-x-4">
            <Link
              to="/$locale/credits"
              params={{ locale }}
              className="text-on-ink-muted no-underline hover:text-on-ink"
            >
              {t('footer.credits')}
            </Link>
            <LegalLinks locale={locale} className="contents [&_a]:text-on-ink-muted [&_a]:no-underline [&_a:hover]:text-on-ink" />
            <span>{t('footer.mapData')}</span>
          </span>
        </div>
      </div>
    </footer>
  );
}

