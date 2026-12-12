import type { ReactNode } from "react";
import { Slot } from "@radix-ui/react-slot";
import type { CitationView } from "@kathapp/shared";

/**
 * A citation is the provenance of everything around it, so it carries weight
 * on the page rather than sitting in a list of links. The gold rule on hover
 * is one of the three jobs the accent colour is allowed to do.
 *
 * The source link arrives as a child rather than as an href: a plain anchor
 * would reload the page and throw away client-side routing.
 */
export function Citation({
  citation,
  children,
  externalUrl,
  externalLabel,
  heading,
  lang,
  translationLabel,
}: {
  citation: Pick<
    CitationView,
    "locus" | "excerpt" | "excerptLatin" | "excerptTranslation"
  >;
  /** The source link, already built by the caller so routing survives. */
  children: ReactNode;
  /** The original document on the web, opened in a new tab. */
  externalUrl?: string | null;
  externalLabel?: string;
  /** Replaces the locus as the eyebrow, e.g. "Zitat aus der Quelle · Englisch · Nr. 11". */
  heading?: ReactNode;
  /** Language of the excerpt (BCP 47), so screen readers pronounce it right. */
  lang?: string;
  /** Label before the translation, e.g. "Übersetzung (sinngemäß)". */
  translationLabel?: string;
}) {
  return (
    <div className="relative mb-5 flex flex-col gap-2.5 rounded-r-md border-l-2 border-accent/50 bg-surface py-4 pl-5 pr-4 shadow-elev-1 transition-colors hover:border-accent">
      <span className="eyebrow text-muted">{heading ?? citation.locus}</span>
      {citation.excerptLatin ? (
        <p
          lang="la"
          className="max-w-measure font-serif text-[1.0625rem] italic leading-prose"
        >
          {citation.excerptLatin}
        </p>
      ) : null}
      {citation.excerpt ? (
        <p
          lang={lang}
          className="max-w-measure font-serif text-sm leading-prose text-muted"
        >
          {citation.excerpt}
        </p>
      ) : null}
      {citation.excerpt && citation.excerptTranslation ? (
        <p
          data-testid="excerpt-translation"
          className="max-w-measure text-[0.8125rem] leading-prose text-muted"
        >
          {translationLabel ? (
            <span className="font-semibold">{translationLabel}: </span>
          ) : null}
          {citation.excerptTranslation}
        </p>
      ) : null}
      <p className="flex items-center gap-2 text-xs text-muted">
        <span aria-hidden="true" className="h-px w-4 bg-border-strong" />
        <Slot className="font-medium text-text underline-offset-4 hover:underline">
          {children}
        </Slot>
        {externalUrl ? (
          <a
            href={externalUrl}
            rel="noopener noreferrer"
            target="_blank"
            className="ml-auto shrink-0 font-semibold text-accent-text underline-offset-4 hover:underline"
          >
            {externalLabel ?? "Original"} ↗
          </a>
        ) : null}
      </p>
    </div>
  );
}
