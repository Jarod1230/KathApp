import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  applyPreference,
  readStoredPreference,
  storePreference,
  type ThemePreference,
} from '../lib/theme';
import { IconMonitor, IconMoon, IconSun } from './Ornament';

const ORDER: ThemePreference[] = ['system', 'light', 'dark'];

const ICONS = { system: IconMonitor, light: IconSun, dark: IconMoon } as const;

/**
 * Cycles through system, light and dark. A three-state control rather than a
 * two-state switch, because "follow the operating system" is a real answer and
 * a plain toggle cannot express it.
 */
export function ThemeToggle({ className = '' }: { className?: string }) {
  const { t } = useTranslation('common');
  const [preference, setPreference] = useState<ThemePreference>('system');

  useEffect(() => {
    const stored = readStoredPreference();
    setPreference(stored);
    applyPreference(stored);
  }, []);

  function advance() {
    const next = ORDER[(ORDER.indexOf(preference) + 1) % ORDER.length];
    setPreference(next);
    storePreference(next);
    applyPreference(next);
  }

  const Icon = ICONS[preference];

  return (
    <button
      type="button"
      onClick={advance}
      data-preference={preference}
      aria-label={`${t('theme.label')}: ${t(`theme.${preference}`)}`}
      title={`${t('theme.label')}: ${t(`theme.${preference}`)}`}
      className={`inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1.5 text-xs font-medium text-muted transition-colors hover:border-border-strong hover:text-text ${className}`}
    >
      <Icon className="h-4 w-4" />
      <span>{t(`theme.${preference}`)}</span>
    </button>
  );
}
