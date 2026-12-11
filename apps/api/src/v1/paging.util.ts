import { SEARCH_DEFAULT_LIMIT, SEARCH_MAX_LIMIT } from '@kathapp/shared';

function toNumber(raw: number | string | undefined): number {
  if (typeof raw === 'number') return raw;
  if (typeof raw !== 'string' || raw.trim() === '') return Number.NaN;
  return Number(raw);
}

/** Same clamping rule as ADR 0004: never a 400 for a bad page cursor. */
export function clampLimit(raw: number | string | undefined): number {
  const value = toNumber(raw);
  if (!Number.isFinite(value)) return SEARCH_DEFAULT_LIMIT;
  return Math.min(SEARCH_MAX_LIMIT, Math.max(1, Math.trunc(value)));
}

export function clampOffset(raw: number | string | undefined): number {
  const value = toNumber(raw);
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.trunc(value));
}
