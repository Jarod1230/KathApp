/**
 * Stable database ids for curated content (ADR 0008).
 *
 * Every row the curated import writes gets an id derived from the key in the
 * dataset, so a second run updates the same rows instead of adding copies, and
 * other imports (images, ADR 0007) can address a saint or miracle without a
 * lookup. Keep this rule stable: changing it orphans every imported row.
 */
export type CuratedKind =
  | 'saint'
  | 'miracle'
  | 'source'
  | 'citation'
  | 'recognition'
  | 'edge';

export const CURATED_ID_PREFIX = 'cur_';

/** Lowercase letters, digits and single hyphens; no leading or trailing hyphen. */
export const CURATED_KEY_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function curatedId(kind: CuratedKind, key: string): string {
  return `${CURATED_ID_PREFIX}${kind}_${key}`;
}

export function isCuratedId(id: string): boolean {
  return id.startsWith(CURATED_ID_PREFIX);
}
