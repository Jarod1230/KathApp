import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

/**
 * Impressum and Datenschutz must be reachable from every page (§ 5 DDG:
 * "leicht erkennbar, unmittelbar erreichbar"). The footer carries them; the
 * full-screen map has no footer, so HomePage and the mobile menu carry them
 * too.
 */
export function LegalLinks({
  locale,
  className,
  onNavigate,
}: {
  locale: string;
  className?: string;
  onNavigate?: () => void;
}) {
  const { t } = useTranslation('common');
  return (
    <span className={className}>
      <Link to="/$locale/imprint" params={{ locale }} onClick={onNavigate}>
        {t('legal.imprint')}
      </Link>
      <Link to="/$locale/privacy" params={{ locale }} onClick={onNavigate}>
        {t('legal.privacy')}
      </Link>
    </span>
  );
}
