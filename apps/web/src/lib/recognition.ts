import {
  APPROVAL_LEVELS,
  RECOGNITION_STANDINGS,
  STANDING_UNKNOWN,
  type ApprovalLevel,
  type LocationPrecision,
  type RecognitionStanding,
  type StandingFilter,
} from '@kathapp/shared';

/** Every value the standing filter offers, in display order. */
export const STANDING_FILTERS: readonly StandingFilter[] = [
  // "Anerkannt" first: it opens into its approval levels (ADR 0011).
  'approved',
  ...RECOGNITION_STANDINGS.filter((s) => s !== 'approved'),
  STANDING_UNKNOWN,
];

/** A null standing means "no published, sourced decision": shown as unknown. */
export function standingKey(standing: RecognitionStanding | null): StandingFilter {
  return standing ?? STANDING_UNKNOWN;
}

/**
 * Colour of a standing as a CSS variable from tokens.css. Only used for
 * non-text marks (dots, map markers); the label next to it carries the
 * meaning, so colour is never the only signal.
 */
export const STANDING_COLOR_VAR: Record<StandingFilter, string> = {
  approved: '--color-standing-approved',
  under_examination: '--color-standing-under-examination',
  cautioned: '--color-standing-cautioned',
  not_approved: '--color-standing-not-approved',
  unknown: '--color-standing-unknown',
};

/**
 * How a location is drawn. Exact and locality are points; region and
 * country are areas, so the map does not claim a precision that the record
 * does not have (ADR 0006). Radii are drawing conventions, not data.
 */
export type MarkerShape =
  | { kind: 'point' }
  | { kind: 'area'; radiusMeters: number };

export function markerShape(precision: LocationPrecision): MarkerShape {
  switch (precision) {
    case 'exact':
    case 'locality':
      return { kind: 'point' };
    case 'region':
      return { kind: 'area', radiusMeters: 25_000 };
    case 'country':
      return { kind: 'area', radiusMeters: 150_000 };
  }
}

/** Parse the `standing` URL parameter (comma list) into known values only. */
export function standingsFromParam(raw: unknown): StandingFilter[] {
  if (typeof raw !== 'string') return [];
  const allowed = new Set<string>(STANDING_FILTERS);
  return [
    ...new Set(
      raw
        .split(',')
        .map((v) => v.trim())
        .filter((v) => allowed.has(v)),
    ),
  ] as StandingFilter[];
}

export function standingsToParam(values: readonly StandingFilter[]): string | undefined {
  const ordered = STANDING_FILTERS.filter((v) => values.includes(v));
  return ordered.length ? ordered.join(',') : undefined;
}

/** Parse the `level` URL parameter (comma list) into known values only (ADR 0011). */
export function levelsFromParam(raw: unknown): ApprovalLevel[] {
  if (typeof raw !== 'string') return [];
  const values = raw.split(',').map((v) => v.trim());
  return APPROVAL_LEVELS.filter((v) => values.includes(v));
}

export function levelsToParam(values: readonly ApprovalLevel[]): string | undefined {
  const ordered = APPROVAL_LEVELS.filter((v) => values.includes(v));
  return ordered.length ? ordered.join(',') : undefined;
}

/**
 * `decidedOn` is free text because historical dates are often partial
 * (ADR 0006). Write the common shapes as a reader would say them —
 * `1862-01-18` as "18. Januar 1862", `2016-04` as "April 2016" — and leave
 * anything else exactly as recorded rather than guess at it.
 */
export function formatDecidedOn(value: string, uiLocale: string): string {
  const full = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const month = /^(\d{4})-(\d{2})$/.exec(value);
  const parts = full ?? month;
  if (!parts) return value;
  const [y, m, d] = [Number(parts[1]), Number(parts[2]), full ? Number(parts[3]) : 1];
  const date = new Date(Date.UTC(y, m - 1, d));
  // Reject 2016-13 or 2016-02-31 instead of letting Date roll them over.
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    return value;
  }
  // Years before 100 would need setUTCFullYear; none are recorded, so keep them raw.
  if (y < 100) return value;
  return new Intl.DateTimeFormat(uiLocale, {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'long',
    ...(full ? { day: 'numeric' } : {}),
  }).format(date);
}

/** "en" -> "Englisch" in the UI language; null when unknown or unnamed. */
export function languageName(code: string | null | undefined, uiLocale: string): string | null {
  if (!code) return null;
  try {
    const name = new Intl.DisplayNames([uiLocale], { type: 'language' }).of(code);
    return name && name !== code ? name : null;
  } catch {
    return null;
  }
}

/**
 * True when the recorded decision is already part of the quoted excerpt, so
 * the page need not print the same words twice.
 */
export function determinationInExcerpt(
  determination: string | null,
  excerpt: string | null | undefined,
): boolean {
  if (!determination || !excerpt) return false;
  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
  return norm(excerpt).includes(norm(determination));
}
