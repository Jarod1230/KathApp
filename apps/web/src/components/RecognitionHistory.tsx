import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  approvalLevelOf,
  determinationInExcerpt,
  type RecognitionView,
} from '@kathapp/shared';
import { formatDecidedOn, languageName } from '../lib/recognition';
import { Citation } from './Citation';
import { StandingBadge } from './StandingBadge';

/**
 * The church standing of a miracle and how it came about (ADR 0006).
 *
 * Read top to bottom by someone without church vocabulary (ADR 0012): first
 * the current standing in one plain sentence, then the steps in the order
 * they happened, each with what happened in plain words and the quoted
 * source as proof underneath. The API lists recognitions newest first; the
 * first one stays the current standing.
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
  const { t, i18n } = useTranslation('entity');
  const uiLocale = i18n.language || 'de';
  const current = recognitions[0];
  const steps = [...recognitions].reverse();
  const summaryLevel =
    current?.standing === 'approved' ? approvalLevelOf(current) : null;

  return (
    <div className="flex flex-col gap-6" data-testid="recognition-history">
      <div className="card flex flex-col gap-3 p-5">
        <div className="text-base">
          <StandingBadge
            variant="pill"
            standing={current?.standing ?? null}
            level={summaryLevel}
          />
        </div>
        {current ? (
          <p
            data-testid="standing-summary"
            className="max-w-measure font-serif text-[1.0625rem] leading-prose text-text"
          >
            {summaryLevel
              ? `${t(`level.hint_${summaryLevel}`)}.`
              : t(`standing.hint_${current.standing}`)}
            {steps.length > 1 ? ` ${t('standing.seeSteps')}` : ''}
          </p>
        ) : null}
        {!current ? <p className="text-sm text-muted">{t('standing.none')}</p> : null}
        <p className="max-w-measure border-t border-border pt-3 text-xs leading-prose text-muted">
          {t('standing.note')}
        </p>
      </div>

      {steps.length > 0 && (
        <div className="flex flex-col gap-3">
          <h3 className="eyebrow text-muted">
            {steps.length > 1 ? t('standing.history') : t('standing.single')}
          </h3>
          <ol className="relative ml-1 flex flex-col gap-6 border-l border-border pl-5">
            {steps.map((r) => {
              const isCurrent = r === current;
              const language = languageName(r.citation.source?.language, uiLocale);
              const showDetermination = !determinationInExcerpt(
                r.determination,
                r.citation.excerpt,
              );
              return (
                <li
                  key={r.id}
                  data-current={isCurrent ? 'true' : 'false'}
                  className="relative flex flex-col gap-2"
                >
                  <span
                    aria-hidden="true"
                    className={`absolute -left-[1.6rem] top-2 h-2.5 w-2.5 rounded-full border-2 border-bg ${
                      isCurrent ? 'bg-accent' : 'bg-border-strong'
                    }`}
                  />
                  <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="font-display text-xl font-semibold leading-tight text-text">
                      {r.decidedOn
                        ? formatDecidedOn(r.decidedOn, uiLocale)
                        : t('standing.dateUnknown')}
                    </span>
                    <StandingBadge standing={r.standing} />
                    {isCurrent && steps.length > 1 ? (
                      <span className="rounded-full border border-accent/50 px-2 py-0.5 text-[0.7rem] font-semibold uppercase tracking-wide text-accent-text">
                        {t('standing.current')}
                      </span>
                    ) : null}
                  </p>
                  {r.explanation ? (
                    <p className="max-w-measure text-[0.9375rem] leading-prose text-text">
                      {r.explanation}
                    </p>
                  ) : null}
                  <dl className="flex flex-wrap gap-x-5 gap-y-1 text-[0.8125rem] text-muted">
                    {r.authority ? (
                      <div className="flex gap-1.5">
                        <dt>{t('standing.authority')}:</dt>
                        <dd className="text-text">{r.authority}</dd>
                      </div>
                    ) : null}
                    {r.authorityLevel ? (
                      <div className="flex gap-1.5">
                        <dt>{t('authorityLevel.label')}:</dt>
                        <dd className="text-text">{t(`authorityLevel.${r.authorityLevel}`)}</dd>
                      </div>
                    ) : null}
                    <div className="flex gap-1.5">
                      <dt>{t('standing.track')}:</dt>
                      <dd className="text-text">{t(`track.${r.track}`)}</dd>
                    </div>
                    {r.determination && showDetermination ? (
                      <div className="basis-full">
                        <dt className="inline">{t('standing.determination')}: </dt>
                        <dd className="inline font-serif italic text-text">„{r.determination}“</dd>
                        {r.determinationTranslation ? (
                          <dd className="mt-0.5 text-muted">
                            {t('standing.translation')}: {r.determinationTranslation}
                          </dd>
                        ) : null}
                      </div>
                    ) : null}
                  </dl>
                  <Citation
                    citation={r.citation}
                    externalUrl={r.citation.source?.url}
                    externalLabel={originalLabel}
                    lang={r.citation.source?.language ?? undefined}
                    translationLabel={t('standing.translation')}
                    heading={[
                      language
                        ? t('standing.quoteIn', { language })
                        : t('standing.quote'),
                      r.citation.locus,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  >
                    {sourceLink(r)}
                  </Citation>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </div>
  );
}
