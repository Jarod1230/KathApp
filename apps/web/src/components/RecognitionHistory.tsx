import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { approvalLevelOf, type RecognitionView } from '@kathapp/shared';
import { Citation } from './Citation';
import { StandingBadge } from './StandingBadge';

/**
 * The church standing of a miracle and how it came about (ADR 0006). The
 * newest recognition is the current standing; older ones are history. Every
 * entry shows its source, because a standing without one is not shown at all.
 */
export function RecognitionHistory({
  recognitions,
  sourceLink,
  originalLabel,
}: {
  recognitions: RecognitionView[];
  /** Builds the router link to a citation's source. */
  sourceLink: (recognition: RecognitionView) => ReactNode;
  /** Label of the link to the original document, when the source has a URL. */
  originalLabel?: string;
}) {
  const { t } = useTranslation('entity');
  const [current, ...older] = recognitions;

  return (
    <div className="flex flex-col gap-4" data-testid="recognition-history">
      <div className="card flex flex-col gap-3 p-5">
        <div className="text-base">
          <StandingBadge
            variant="pill"
            standing={current?.standing ?? null}
            determination={current?.determination}
            level={current ? approvalLevelOf(current) : null}
          />
        </div>
        {!current ? <p className="text-sm text-muted">{t('standing.none')}</p> : null}
        <p className="max-w-measure border-t border-border pt-3 text-xs leading-prose text-muted">
          {t('standing.note')}
        </p>
      </div>

      {recognitions.length > 0 && (
        <ol className="relative ml-1 flex flex-col gap-3 border-l border-border pl-5">
          {[current, ...older].map((r, index) => (
            <li key={r.id} data-current={index === 0 ? 'true' : 'false'} className="relative">
              <span
                aria-hidden="true"
                className={`absolute -left-[1.6rem] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-bg ${
                  index === 0 ? 'bg-accent' : 'bg-border-strong'
                }`}
              />
              <p className="mb-2 flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted">
                {index > 0 ? (
                  <StandingBadge standing={r.standing} determination={r.determination} />
                ) : null}
                <span>{t(`track.${r.track}`)}</span>
                {r.authority ? (
                  <span>
                    {t('standing.authority')}: <span className="text-text">{r.authority}</span>
                  </span>
                ) : null}
                {r.authorityLevel ? (
                  <span>
                    {t('authorityLevel.label')}:{' '}
                    <span className="text-text">{t(`authorityLevel.${r.authorityLevel}`)}</span>
                  </span>
                ) : null}
                {r.decidedOn ? (
                  <span>
                    {t('standing.decidedOn')}: <span className="text-text">{r.decidedOn}</span>
                  </span>
                ) : null}
              </p>
              <Citation
                citation={r.citation}
                externalUrl={r.citation.source?.url}
                externalLabel={originalLabel}
              >
                {sourceLink(r)}
              </Citation>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
