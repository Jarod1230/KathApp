import type { ReactNode } from 'react';
import { Fleuron } from './Ornament';

export function PageHeader({
  kicker,
  title,
  byline,
  lead,
  aside,
}: {
  kicker?: string;
  title: string;
  /** Facts under the title: small, sans, muted. */
  byline?: ReactNode;
  /** One introductory sentence, set larger in the reading face. */
  lead?: ReactNode;
  /** Something that sits to the right of the title on wide screens. */
  aside?: ReactNode;
}) {
  return (
    <header className="relative flex flex-col gap-5 border-b border-border pb-8 pt-4 md:flex-row md:items-end md:justify-between md:gap-10">
      <div className="flex min-w-0 flex-col gap-3">
        {kicker ? (
          <p data-slot="kicker" className="eyebrow flex items-center gap-3 text-accent-text">
            <span aria-hidden="true" className="h-px w-8 bg-accent" />
            {kicker}
          </p>
        ) : null}
        <h1 className="text-balance font-display text-display font-medium leading-tight tracking-[-0.01em]">
          {title}
        </h1>
        {lead ? (
          <p className="max-w-measure font-serif text-lg leading-snug text-muted md:text-xl">
            {lead}
          </p>
        ) : null}
        {byline ? (
          <p className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted">{byline}</p>
        ) : null}
      </div>
      {aside ? <div className="shrink-0">{aside}</div> : null}
    </header>
  );
}

/** A labelled hairline. The label is a real heading so the outline survives. */
export function SectionRule({ label }: { label: string }) {
  return (
    <div className="mb-5 mt-12 flex items-center gap-4 first:mt-0">
      <h2 className="whitespace-nowrap font-display text-2xl font-semibold leading-tight text-text">
        {label}
      </h2>
      <span aria-hidden="true" className="h-px flex-1 bg-border" />
      <Fleuron className="hidden h-2.5 w-16 text-ornament opacity-70 sm:block" />
    </div>
  );
}

export function Prose({ children }: { children: ReactNode }) {
  return (
    <div className="max-w-measure font-serif text-[1.0625rem] leading-prose [&>p+p]:mt-4">
      {children}
    </div>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <p className="rounded-md border border-dashed border-border-strong bg-surface-sunken/40 px-5 py-6 text-center font-serif italic text-muted">
      {message}
    </p>
  );
}
