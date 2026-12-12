import { useTranslation } from 'react-i18next';
import type { ApprovalLevel, RecognitionStanding } from '@kathapp/shared';
import { STANDING_COLOR_VAR, standingKey } from '../lib/recognition';
import { ApprovalLevelIcon } from './ApprovalLevelIcon';

/**
 * The ecclesiastical standing of a miracle: a coloured dot plus a written
 * label, and the verbatim decision when there is one. The label is the
 * simplified group (ADR 0006); `determination` is what the source says.
 *
 * `variant="pill"` sets the label in a tinted capsule for lists and headers.
 * `level` adds who approved it (ADR 0011), e.g. "Anerkannt · Papst / Vatikan".
 */
export function StandingBadge({
  standing,
  determination,
  level,
  variant = 'inline',
}: {
  standing: RecognitionStanding | null;
  determination?: string | null;
  level?: ApprovalLevel | null;
  variant?: 'inline' | 'pill';
}) {
  const { t } = useTranslation('entity');
  const key = standingKey(standing);
  const color = `var(${STANDING_COLOR_VAR[key]})`;
  const shownLevel = standing === 'approved' && level ? level : null;
  const label = t(`standing.${key}`);
  const levelPart = shownLevel ? (
    <>
      <span aria-hidden="true" className="text-muted">
        ·
      </span>
      <ApprovalLevelIcon level={shownLevel} className="h-3.5 w-3.5 self-center" />
      <span>{t(`level.${shownLevel}`)}</span>
    </>
  ) : null;
  const hint = shownLevel ? t(`level.hint_${shownLevel}`) : undefined;
  return (
    <span
      data-testid="standing"
      data-standing={key}
      data-level={shownLevel ?? undefined}
      title={hint}
      className="inline-flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm"
    >
      {variant === 'pill' ? (
        <span
          className="standing-pill inline-flex items-center gap-1.5 self-center rounded-full px-2.5 py-0.5 text-xs font-semibold text-text"
          style={{ ['--pill-color' as string]: color }}
        >
          <StandingDot standing={standing} />
          {label}
          {levelPart}
        </span>
      ) : (
        <span className="inline-flex items-baseline gap-1.5">
          <StandingDot standing={standing} />
          <span className="inline-flex items-baseline gap-1.5 font-medium text-text">
            {label}
            {levelPart}
          </span>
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
