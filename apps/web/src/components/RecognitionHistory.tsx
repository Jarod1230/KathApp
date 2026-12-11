import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { RecognitionView } from '@kathapp/shared';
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
}: {
  recognitions: RecognitionView[];
  /** Builds the router link to a citation's source. */
  sourceLink: (recognition: RecognitionView) => ReactNode;
}) {
  const { t } = useTranslation('entity');
  const [current, ...older] = recognitions;

  return (
    <div className="flex flex-col gap-4" data-testid="recognition-history">
      <div className="flex flex-col gap-2">
        <StandingBadge
          standing={current?.standing ?? null}
          determination={current?.determination}
        />
        {!current ? <p className="text-sm text-muted">{t('standing.none')}</p> : null}
        <p className="max-w-measure text-xs leading-prose text-muted">{t('standing.note')}</p>
      </div>

      {recognitions.length > 0 && (
        <ol className="flex flex-col gap-2">
          {[current, ...older].map((r, index) => (
            <li key={r.id} data-current={index === 0 ? 'true' : 'false'}>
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
                {r.decidedOn ? (
                  <span>
                    {t('standing.decidedOn')}: <span className="text-text">{r.decidedOn}</span>
                  </span>
                ) : null}
              </p>
              <Citation citation={r.citation}>{sourceLink(r)}</Citation>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
