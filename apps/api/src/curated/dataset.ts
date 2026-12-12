import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  RECOGNITION_AUTHORITIES,
  RECOGNITION_STANDINGS,
  RECOGNITION_TRACKS,
  determinationInExcerpt,
  validateLocationFields,
  type LocationPrecision,
  type RecognitionAuthority,
  type RecognitionStanding,
  type RecognitionTrack,
} from '@kathapp/shared';
import { CURATED_KEY_PATTERN } from './ids';

/**
 * The curated dataset (ADR 0008): reviewed knowledge content, kept as JSON in
 * the repository so every fact arrives through a pull request with its source.
 *
 * The shape is deliberately close to what a reviewer reads, not to the tables:
 * a miracle carries its recognitions and its saints inline. `applyDataset`
 * turns it into rows.
 */

/** Both content locales are required. CLAUDE.md: DE and EN, never one alone. */
export type Localized = { de: string; en: string };
/** A translation that is only needed in the locales the source is not in. */
export type PartialLocalized = Partial<Localized>;

export type CuratedStatus = 'published' | 'draft';

export interface CuratedCitation {
  /** Key of an entry in sources.json. */
  source: string;
  /** Where in the source: a section, a heading, a page. Free text. */
  locus: string;
  /** Short verbatim quote from the source, in its original language. */
  excerpt?: string;
  excerptLatin?: string;
  /**
   * ADR 0012 (Nachtrag): the excerpt translated by meaning, keyed by locale.
   * Required on every citation with an excerpt, for every locale other than
   * the source's language; never in the source's own language.
   */
  excerptTranslation?: PartialLocalized;
}

export interface CuratedSource {
  key: string;
  status?: CuratedStatus;
  /** BCP 47 language of the source itself, e.g. "it", "pt". */
  language: string;
  author?: string;
  year?: number;
  url: string;
  title: Localized;
  notes: Localized;
}

export interface CuratedSaint {
  key: string;
  status?: CuratedStatus;
  deathYear?: number;
  deathYearApprox?: boolean;
  name: Localized;
  shortBio: Localized;
  citations: CuratedCitation[];
}

export interface CuratedLocation {
  latitude: number;
  longitude: number;
  precision: LocationPrecision;
}

export interface CuratedRecognition {
  status?: CuratedStatus;
  track: RecognitionTrack;
  standing: RecognitionStanding;
  /** The decision as the source words it. Never paraphrased into a formula. */
  determination?: string;
  decidedOn?: string;
  authority: Localized;
  /**
   * ADR 0012: what this entry means, in one or two plain sentences for
   * readers without church vocabulary. Required. It restates only what the
   * determination, the excerpt and the fields above already say.
   */
  explanation: Localized;
  /**
   * The determination translated by meaning, like `citation.excerptTranslation`.
   * Needed only when the determination is not already part of the excerpt,
   * because only then does the page print it.
   */
  determinationTranslation?: PartialLocalized;
  /**
   * ADR 0011: the highest instance whose decision or confirmation this entry
   * documents. Required here; a report by Holy See media of a bishop's
   * decision is `diocesan`.
   */
  authorityLevel: RecognitionAuthority;
  citation: CuratedCitation;
}

export interface CuratedSaintLink {
  saint: string;
  note?: string;
  citation?: CuratedCitation;
}

export interface CuratedMiracle {
  key: string;
  status?: CuratedStatus;
  approxDate?: string;
  /** ISO 3166-1 alpha-2 of the present-day state. */
  countryCode?: string;
  location?: CuratedLocation;
  /** Where the coordinates come from. For reviewers only; not stored. */
  locationNote?: string;
  title: Localized;
  summary: Localized;
  placeName?: Localized;
  citations: CuratedCitation[];
  recognitions?: CuratedRecognition[];
  saints?: CuratedSaintLink[];
}

export interface CuratedDataset {
  sources: CuratedSource[];
  saints: CuratedSaint[];
  miracles: CuratedMiracle[];
}

export const CURATED_FILES = {
  sources: 'sources.json',
  saints: 'saints.json',
  miracles: 'miracles.json',
} as const;

export function loadDataset(dir: string): CuratedDataset {
  const read = (file: string): unknown =>
    JSON.parse(readFileSync(join(dir, file), 'utf8'));
  return {
    sources: read(CURATED_FILES.sources) as CuratedSource[],
    saints: read(CURATED_FILES.saints) as CuratedSaint[],
    miracles: read(CURATED_FILES.miracles) as CuratedMiracle[],
  };
}

/**
 * Maintainer decision 2026-12-11: the standing is shown as the Holy See sees
 * it. Every Holy See domain ends in `.va` (vatican.va, press.vatican.va,
 * vaticannews.va, osservatoreromano.va).
 */
export function isHolySeeUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === 'va' || host.endsWith('.va');
  } catch {
    return false;
  }
}

function isNonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

function isHttpsUrl(v: unknown): boolean {
  if (typeof v !== 'string') return false;
  try {
    return new URL(v).protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Checks everything that can be checked without a database. Returns readable
 * messages, one per problem, each naming the entry it is about. An empty list
 * means the dataset may be imported.
 *
 * The rules mirror the write path of the Suggestion workflow and the publish
 * gates: a public read hides what lacks a translation, a citation or a
 * published source, so the import rejects it instead of storing something
 * that would silently not appear (CLAUDE.md, "the publish gate follows every
 * hop").
 */
export function validateDataset(data: CuratedDataset): string[] {
  const errors: string[] = [];
  const err = (where: string, msg: string): void => {
    errors.push(`${where}: ${msg}`);
  };

  for (const kind of ['sources', 'saints', 'miracles'] as const) {
    if (!Array.isArray(data[kind])) {
      err(kind, 'must be a JSON array');
    }
  }
  if (errors.length > 0) return errors;

  const checkKeys = (
    kind: string,
    rows: { key: unknown }[],
  ): Set<string> => {
    const seen = new Set<string>();
    rows.forEach((row, i) => {
      const where = `${kind}[${i}]`;
      if (typeof row.key !== 'string' || !CURATED_KEY_PATTERN.test(row.key)) {
        err(where, `key must match ${CURATED_KEY_PATTERN} (got ${JSON.stringify(row.key)})`);
        return;
      }
      if (seen.has(row.key)) err(`${kind}.${row.key}`, 'duplicate key');
      seen.add(row.key);
    });
    return seen;
  };

  const sourceKeys = checkKeys('sources', data.sources);
  const saintKeys = checkKeys('saints', data.saints);
  checkKeys('miracles', data.miracles);

  const sourceLanguage = new Map(
    data.sources.map((s) => [s.key, typeof s.language === 'string' ? s.language : '']),
  );
  /**
   * ADR 0012 (Nachtrag): a quote needs a translation into each UI locale it
   * is not written in, and none into its own language.
   */
  const checkTranslation = (
    where: string,
    field: string,
    sourceKey: string,
    value: unknown,
    needed: boolean,
  ): void => {
    const lang = (sourceLanguage.get(sourceKey) ?? '').split('-')[0];
    if (value !== undefined && (typeof value !== 'object' || value === null)) {
      err(where, `${field} must be an object keyed by "de"/"en"`);
      return;
    }
    const v = (value ?? {}) as Record<string, unknown>;
    for (const key of Object.keys(v)) {
      if (key !== 'de' && key !== 'en') err(where, `${field}.${key} is not a UI locale`);
    }
    for (const locale of ['de', 'en'] as const) {
      const present = v[locale] !== undefined;
      if (locale === lang) {
        if (present) err(where, `${field}.${locale} repeats the quote in its own language`);
      } else if (present && !isNonEmpty(v[locale])) {
        err(where, `${field}.${locale} must be non-empty text`);
      } else if (needed && !present) {
        err(where, `${field}.${locale} is required (the quote is in "${lang}")`);
      }
    }
  };

  const publishedSources = new Set(
    data.sources
      .filter((s) => (s.status ?? 'published') === 'published')
      .map((s) => s.key),
  );

  const checkStatus = (where: string, status: unknown): void => {
    if (status !== undefined && status !== 'published' && status !== 'draft') {
      err(where, 'status must be "published" or "draft"');
    }
  };

  const checkLocalized = (
    where: string,
    field: string,
    value: unknown,
    required: boolean,
  ): void => {
    if (value === undefined) {
      if (required) err(where, `${field} is required with "de" and "en"`);
      return;
    }
    const v = value as Partial<Localized>;
    if (typeof value !== 'object' || value === null) {
      err(where, `${field} must be an object with "de" and "en"`);
      return;
    }
    for (const locale of ['de', 'en'] as const) {
      if (!isNonEmpty(v[locale])) err(where, `${field}.${locale} is missing or empty`);
    }
    for (const extra of Object.keys(value)) {
      if (extra !== 'de' && extra !== 'en') {
        err(where, `${field} has unsupported locale "${extra}"`);
      }
    }
  };

  const checkCitation = (
    where: string,
    c: CuratedCitation | undefined,
    ownerPublished: boolean,
  ): void => {
    if (!c || typeof c !== 'object') {
      err(where, 'citation is required');
      return;
    }
    if (!isNonEmpty(c.source) || !sourceKeys.has(c.source)) {
      err(where, `citation source "${String(c.source)}" is not in sources.json`);
    } else if (ownerPublished && !publishedSources.has(c.source)) {
      // The read path drops a citation whose source is unpublished. A
      // published entry would then show without its evidence.
      err(where, `citation source "${c.source}" is not published`);
    }
    if (!isNonEmpty(c.locus)) err(where, 'citation locus is required');
    if (isNonEmpty(c.source) && sourceKeys.has(c.source)) {
      checkTranslation(
        where,
        'excerptTranslation',
        c.source,
        c.excerptTranslation,
        isNonEmpty(c.excerpt),
      );
    }
  };

  data.sources.forEach((s, i) => {
    const where = `sources.${s.key ?? i}`;
    checkStatus(where, s.status);
    if (!isNonEmpty(s.language) || !/^[a-z]{2,3}(-[A-Za-z0-9]+)*$/.test(s.language)) {
      err(where, 'language must be a BCP 47 tag such as "de" or "pt"');
    }
    if (!isHttpsUrl(s.url)) err(where, 'url must be an https URL');
    if (s.year !== undefined && !Number.isInteger(s.year)) err(where, 'year must be an integer');
    checkLocalized(where, 'title', s.title, true);
    // The source page shows this as its description; a source without one
    // is a bare link nobody can judge before opening it.
    checkLocalized(where, 'notes', s.notes, true);
  });

  data.saints.forEach((s, i) => {
    const where = `saints.${s.key ?? i}`;
    const published = (s.status ?? 'published') === 'published';
    checkStatus(where, s.status);
    checkLocalized(where, 'name', s.name, true);
    checkLocalized(where, 'shortBio', s.shortBio, true);
    if (s.deathYear !== undefined && !Number.isInteger(s.deathYear)) {
      err(where, 'deathYear must be an integer');
    }
    if (!Array.isArray(s.citations) || s.citations.length === 0) {
      err(where, 'at least one citation is required');
    } else {
      s.citations.forEach((c, j) => checkCitation(`${where}.citations[${j}]`, c, published));
    }
  });

  const publishedSaints = new Set(
    data.saints
      .filter((s) => (s.status ?? 'published') === 'published')
      .map((s) => s.key),
  );

  const saintsWithMiracle = new Set<string>();
  data.miracles.forEach((m, i) => {
    const where = `miracles.${m.key ?? i}`;
    const published = (m.status ?? 'published') === 'published';
    checkStatus(where, m.status);
    checkLocalized(where, 'title', m.title, true);
    checkLocalized(where, 'summary', m.summary, true);
    checkLocalized(where, 'placeName', m.placeName, false);

    if (m.location !== undefined) {
      const loc = m.location;
      const problems = validateLocationFields({
        latitude: typeof loc?.latitude === 'number' ? loc.latitude : Number.NaN,
        longitude: typeof loc?.longitude === 'number' ? loc.longitude : Number.NaN,
        locationPrecision: loc?.precision ?? null,
        countryCode: m.countryCode ?? null,
      });
      for (const p of problems) err(where, `location: ${p}`);
      if (!isNonEmpty(m.locationNote)) {
        err(where, 'locationNote must say where the coordinates come from');
      }
    } else if (m.countryCode !== undefined) {
      for (const p of validateLocationFields({ countryCode: m.countryCode })) {
        err(where, `location: ${p}`);
      }
    }

    if (!Array.isArray(m.citations) || m.citations.length === 0) {
      err(where, 'at least one citation is required');
    } else {
      m.citations.forEach((c, j) => checkCitation(`${where}.citations[${j}]`, c, published));
    }

    (m.recognitions ?? []).forEach((r, j) => {
      const rw = `${where}.recognitions[${j}]`;
      const rPublished = published && (r.status ?? 'published') === 'published';
      checkStatus(rw, r.status);
      if (!(RECOGNITION_TRACKS as readonly string[]).includes(r.track)) {
        err(rw, `track must be one of ${RECOGNITION_TRACKS.join('|')}`);
      }
      if (!(RECOGNITION_STANDINGS as readonly string[]).includes(r.standing)) {
        err(rw, `standing must be one of ${RECOGNITION_STANDINGS.join('|')}`);
      }
      if (!(RECOGNITION_AUTHORITIES as readonly string[]).includes(r.authorityLevel)) {
        err(rw, `authorityLevel must be one of ${RECOGNITION_AUTHORITIES.join('|')}`);
      } else if (r.track === 'cause_of_saints' && r.authorityLevel !== 'holy_see') {
        err(rw, 'a cause of saints is decided by the Holy See: authorityLevel must be holy_see');
      }
      checkLocalized(rw, 'authority', r.authority, true);
      checkLocalized(rw, 'explanation', r.explanation, true);
      checkCitation(`${rw}.citation`, r.citation, rPublished);
      if (r.citation && isNonEmpty(r.citation.source)) {
        checkTranslation(
          rw,
          'determinationTranslation',
          r.citation.source,
          r.determinationTranslation,
          isNonEmpty(r.determination) &&
            !determinationInExcerpt(r.determination, r.citation.excerpt),
        );
      }
    });

    // The current standing (the last published recognition, ADR 0006) must
    // rest on a Holy See source. Earlier entries may cite a diocese or a
    // shrine: they are history, not the standing shown on the map.
    const recs = (m.recognitions ?? []).filter(
      (r) => (r.status ?? 'published') === 'published',
    );
    const current = recs[recs.length - 1];
    if (published && current?.citation) {
      const src = data.sources.find((x) => x.key === current.citation.source);
      if (src && !isHolySeeUrl(src.url)) {
        err(
          `${where}.recognitions[${(m.recognitions ?? []).indexOf(current)}]`,
          `the current standing must cite a Holy See source (*.va), not "${src.key}"`,
        );
      }
    }

    const linked = new Set<string>();
    (m.saints ?? []).forEach((link, j) => {
      const lw = `${where}.saints[${j}]`;
      if (!isNonEmpty(link.saint) || !saintKeys.has(link.saint)) {
        err(lw, `saint "${String(link.saint)}" is not in saints.json`);
        return;
      }
      if (linked.has(link.saint)) err(lw, `saint "${link.saint}" is linked twice`);
      linked.add(link.saint);
      if (published && !publishedSaints.has(link.saint)) {
        // The read path drops an edge to an unpublished saint without a trace.
        err(lw, `saint "${link.saint}" is not published`);
      }
      if (link.citation !== undefined) {
        checkCitation(`${lw}.citation`, link.citation, published);
      }
      if (published) saintsWithMiracle.add(link.saint);
    });
  });

  // The directory is about miracles and the saints behind them: a saint
  // enters the dataset only together with a miracle (maintainer, 2026-12-12).
  data.saints.forEach((s, i) => {
    if ((s.status ?? 'published') !== 'published' || saintsWithMiracle.has(s.key)) return;
    err(`saints.${s.key ?? i}`, 'is linked to no published miracle; add a saint only with its miracle');
  });

  return errors;
}
