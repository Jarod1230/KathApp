import type { ApprovalLevel } from '@kathapp/shared';

/**
 * Emblem of an approval level (ADR 0011), drawn for this app:
 * a radiant star for a beatification or canonization, crossed keys for the
 * Pope and the Holy See, a mitre for the diocesan bishop. Decorative: the
 * written label beside it carries the meaning.
 */
export function ApprovalLevelIcon({
  level,
  className = 'h-4 w-4',
}: {
  level: ApprovalLevel;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      focusable="false"
      className={`approval-icon approval-icon--${level} shrink-0 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {level === 'cause_of_saints' ? (
        <>
          <path
            d="M8 1.2 9.35 6.65 14.8 8 9.35 9.35 8 14.8 6.65 9.35 1.2 8 6.65 6.65Z"
            fill="currentColor"
            stroke="none"
          />
          <path d="m3.7 3.7 1.6 1.6M12.3 3.7l-1.6 1.6M3.7 12.3l1.6-1.6M12.3 12.3l-1.6-1.6" />
        </>
      ) : level === 'holy_see' ? (
        <>
          {/* Two keys crossed in saltire: bow at the bottom, bit at the top. */}
          <g transform="rotate(40 8 8)">
            <circle cx="8" cy="12.6" r="1.7" />
            <path d="M8 10.9V1.8M8 2.6h1.9M8 4.4h1.4" />
          </g>
          <g transform="rotate(-40 8 8)">
            <circle cx="8" cy="12.6" r="1.7" />
            <path d="M8 10.9V1.8M8 2.6H6.1M8 4.4H6.6" />
          </g>
        </>
      ) : (
        <>
          {/* Mitre: pointed crown with the vertical band and the lower band. */}
          <path
            d="M3.6 14.4V8.4C3.6 6 5.6 3.9 8 1.6c2.4 2.3 4.4 4.4 4.4 6.8v6Z"
            fill="currentColor"
            fillOpacity="0.18"
          />
          <path d="M8 4.6v9.8M3.6 11.2h8.8M6.4 7.4h3.2" />
        </>
      )}
    </svg>
  );
}
