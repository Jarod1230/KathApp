import { useTranslation } from 'react-i18next';
import type { RecognitionStanding } from '@kathapp/shared';
import { STANDING_COLOR_VAR, standingKey } from '../lib/recognition';

/**
 * The ecclesiastical standing of a miracle: a coloured dot plus a written
 * label, and the verbatim decision when there is one. The label is the
 * simplified group (ADR 0006); `determination` is what the source says.
 */
export function StandingBadge({
  standing,
  determination,
}: {
  standing: RecognitionStanding | null;
  determination?: string | null;
}) {
  const { t } = useTranslation('entity');
  const key = standingKey(standing);
  return (
    <span
      data-testid="standing"
      data-standing={key}
      className="inline-flex items-baseline gap-1.5 text-sm"
    >
      <StandingDot standing={standing} />
      <span className="text-text">{t(`standing.${key}`)}</span>
      {determination ? (
        <span className="font-serif italic text-muted">„{determination}“</span>
      ) : null}
    </span>
  );
}

export function StandingDot({ standing }: { standing: RecognitionStanding | null }) {
  return (
    <span
      aria-hidden="true"
      className="inline-block h-2.5 w-2.5 shrink-0 self-center rounded-full"
      style={{ backgroundColor: `var(${STANDING_COLOR_VAR[standingKey(standing)]})` }}
    />
  );
}
