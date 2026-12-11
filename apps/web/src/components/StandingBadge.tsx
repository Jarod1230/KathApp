import { useTranslation } from 'react-i18next';
import type { RecognitionStanding } from '@kathapp/shared';
import { STANDING_COLOR_VAR, standingKey } from '../lib/recognition';

/**
 * The ecclesiastical standing of a miracle: a coloured dot plus a written
 * label, and the verbatim decision when there is one. The label is the
 * simplified group (ADR 0006); `determination` is what the source says.
 *
 * `variant="pill"` sets the label in a tinted capsule for lists and headers.
 */
export function StandingBadge({
  standing,
  determination,
  variant = 'inline',
}: {
  standing: RecognitionStanding | null;
  determination?: string | null;
  variant?: 'inline' | 'pill';
}) {
  const { t } = useTranslation('entity');
  const key = standingKey(standing);
  const color = `var(${STANDING_COLOR_VAR[key]})`;
  return (
    <span
      data-testid="standing"
      data-standing={key}
      className="inline-flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm"
    >
      {variant === 'pill' ? (
        <span
          className="standing-pill inline-flex items-center gap-1.5 self-center rounded-full px-2.5 py-0.5 text-xs font-semibold text-text"
          style={{ ['--pill-color' as string]: color }}
        >
          <StandingDot standing={standing} />
          {t(`standing.${key}`)}
        </span>
      ) : (
        <span className="inline-flex items-baseline gap-1.5">
          <StandingDot standing={standing} />
          <span className="font-medium text-text">{t(`standing.${key}`)}</span>
        </span>
      )}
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
      className="inline-block h-2 w-2 shrink-0 self-center rounded-full"
      style={{
        backgroundColor: `var(${STANDING_COLOR_VAR[standingKey(standing)]})`,
        boxShadow: `0 0 0 3px color-mix(in srgb, var(${STANDING_COLOR_VAR[standingKey(standing)]}) 22%, transparent)`,
      }}
    />
  );
}
