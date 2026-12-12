import { Injectable } from '@nestjs/common';
import {
  APPROVAL_LEVELS,
  MIRACLE_POINTS_MAX,
  RECOGNITION_STANDINGS,
  STANDING_UNKNOWN,
  parseBoundingBox,
  type ApprovalLevel,
  type BoundingBox,
  type LocationPrecision,
  type MiracleListItem,
  type MiracleListResponse,
  type MiraclePoint,
  type MiraclePointsResponse,
  type RecognitionStanding,
  type SaintListResponse,
  type StandingFilter,
} from '@kathapp/shared';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { normalizeContentLocale } from './locale.util';
import { clampLimit, clampOffset } from './paging.util';
import { ImagesService } from './images.service';

/**
 * Public browse lists (ADR 0006): the miracle list, the map points and the
 * saint directory. Unlike /v1/search these answer without a query term.
 *
 * Every hop is gated on `published` and `deletedAt IS NULL`: the listed
 * entity, the recognition that decides its standing, that recognition's
 * citation and the citation's source, and the miracles a saint is counted
 * against. A missed filter here would not raise anything; it would serve
 * unpublished data.
 */

export type MiracleListParams = {
  q?: string;
  locale?: string;
  standing?: string | string[];
  level?: string | string[];
  country?: string;
  bbox?: string;
  hasLocation?: string;
  limit?: number | string;
  offset?: number | string;
};

export type SaintListParams = {
  q?: string;
  locale?: string;
  limit?: number | string;
  offset?: number | string;
};

type Kind = 'saint' | 'miracle';

export { clampLimit, clampOffset } from './paging.util';

/** Accepts `standing=a&standing=b` and `standing=a,b`; drops unknown values. */
export function parseStandings(raw: string | string[] | undefined): StandingFilter[] {
  const values = (Array.isArray(raw) ? raw : raw ? [raw] : [])
    .flatMap((v) => v.split(','))
    .map((v) => v.trim());
  const allowed = new Set<string>([...RECOGNITION_STANDINGS, STANDING_UNKNOWN]);
  return [...new Set(values.filter((v) => allowed.has(v)))] as StandingFilter[];
}

/** Accepts `level=a&level=b` and `level=a,b`; drops unknown values. */
export function parseLevels(raw: string | string[] | undefined): ApprovalLevel[] {
  const values = (Array.isArray(raw) ? raw : raw ? [raw] : [])
    .flatMap((v) => v.split(','))
    .map((v) => v.trim());
  const allowed = new Set<string>(APPROVAL_LEVELS);
  return [...new Set(values.filter((v) => allowed.has(v)))] as ApprovalLevel[];
}

export function parseCountry(raw: string | undefined): string | null {
  const value = (raw ?? '').trim().toUpperCase();
  return /^[A-Z]{2}$/.test(value) ? value : null;
}

function parseBool(raw: string | undefined): boolean | null {
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return null;
}

function likePattern(q: string): string {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

/** The kinds are a fixed whitelist, so inlining them as SQL literals is safe. */
function kindLiteral(kind: Kind): Prisma.Sql {
  return Prisma.raw(kind === 'saint' ? `'saint'` : `'miracle'`);
}

/**
 * One translated field through the fallback chain requested → de → en →
 * any, in a single correlated subquery. Mirrors `pickLocaleValue`; the last
 * step is ordered by locale so it is deterministic.
 */
function translated(
  kind: Kind,
  idColumn: Prisma.Sql,
  field: string,
  locale: string,
): Prisma.Sql {
  return Prisma.sql`(
    SELECT t.value FROM "Translation" t
    WHERE t."entityType" = ${kindLiteral(kind)}
      AND t."entityId" = ${idColumn}
      AND t.field = ${field}
      AND t."deletedAt" IS NULL
    ORDER BY CASE t.locale
      WHEN ${locale} THEN 0 WHEN 'de' THEN 1 WHEN 'en' THEN 2 ELSE 3 END,
      t.locale
    LIMIT 1
  )`;
}

function matchesQuery(kind: Kind, idColumn: Prisma.Sql, q: string): Prisma.Sql {
  return Prisma.sql`EXISTS (
    SELECT 1 FROM "Translation" t
    WHERE t."entityType" = ${kindLiteral(kind)}
      AND t."entityId" = ${idColumn}
      AND t."deletedAt" IS NULL
      AND t.value ILIKE ${likePattern(q)}
  )`;
}

/**
 * The current standing of each miracle: its newest published recognition
 * whose citation and source are both live and published. A recognition whose
 * provenance is not public does not count, so the miracle shows as unknown.
 *
 * `level` mirrors `approvalLevelOf` in @kathapp/shared (ADR 0011): only an
 * approval has a level, a cause of saints always has its own, and otherwise
 * the recorded authority decides (null when not recorded).
 */
const CURRENT_RECOGNITION = Prisma.sql`
  SELECT DISTINCT ON (r."miracleId")
    r."miracleId", r.standing::text AS standing, r.determination,
    CASE
      WHEN r.standing <> 'approved' THEN NULL
      WHEN r.track = 'cause_of_saints' THEN 'cause_of_saints'
      ELSE r."authorityLevel"::text
    END AS level
  FROM "Recognition" r
  JOIN "Citation" c ON c.id = r."citationId" AND c."deletedAt" IS NULL
  JOIN "Source" s ON s.id = c."sourceId"
    AND s.status = 'published' AND s."deletedAt" IS NULL
  WHERE r.status = 'published' AND r."deletedAt" IS NULL
  ORDER BY r."miracleId", r."createdAt" DESC, r.id DESC
`;

type MiracleFilter = {
  q: string;
  standing: StandingFilter[];
  level: ApprovalLevel[];
  country: string | null;
  bbox: BoundingBox | null;
  hasLocation: boolean | null;
};

function miracleConditions(filter: MiracleFilter): Prisma.Sql {
  const conds: Prisma.Sql[] = [
    Prisma.sql`m.status = 'published'`,
    Prisma.sql`m."deletedAt" IS NULL`,
  ];
  if (filter.q) conds.push(matchesQuery('miracle', Prisma.sql`m.id`, filter.q));
  if (filter.country) conds.push(Prisma.sql`m."countryCode" = ${filter.country}`);
  if (filter.hasLocation === true) conds.push(Prisma.sql`m.latitude IS NOT NULL`);
  if (filter.hasLocation === false) conds.push(Prisma.sql`m.latitude IS NULL`);

  // ADR 0011: `level` narrows `approved` and nothing else. Without a
  // standing filter it selects approved miracles of those levels only.
  const standing: StandingFilter[] =
    filter.standing.length === 0 && filter.level.length > 0 ? ['approved'] : filter.standing;
  if (standing.length > 0) {
    const narrowApproved = filter.level.length > 0 && standing.includes('approved');
    const known = standing.filter(
      (s) => s !== STANDING_UNKNOWN && !(narrowApproved && s === 'approved'),
    );
    const parts: Prisma.Sql[] = [];
    if (known.length) parts.push(Prisma.sql`cur.standing = ANY(${known}::text[])`);
    if (narrowApproved) {
      parts.push(
        Prisma.sql`(cur.standing = 'approved' AND cur.level = ANY(${filter.level}::text[]))`,
      );
    }
    if (standing.includes(STANDING_UNKNOWN)) {
      parts.push(Prisma.sql`cur.standing IS NULL`);
    }
    conds.push(Prisma.sql`(${Prisma.join(parts, ' OR ')})`);
  }

  if (filter.bbox) {
    const { west, south, east, north } = filter.bbox;
    conds.push(Prisma.sql`m.latitude BETWEEN ${south} AND ${north}`);
    conds.push(
      west <= east
        ? Prisma.sql`m.longitude BETWEEN ${west} AND ${east}`
        : // Across the antimeridian: everything east of west OR west of east.
          Prisma.sql`(m.longitude >= ${west} OR m.longitude <= ${east})`,
    );
  }
  return Prisma.join(conds, ' AND ');
}

type MiracleRow = {
  id: string;
  label: string | null;
  snippet: string | null;
  placeName: string | null;
  approxDate: string | null;
  countryCode: string | null;
  latitude: number | null;
  longitude: number | null;
  locationPrecision: LocationPrecision | null;
  standing: RecognitionStanding | null;
  level: ApprovalLevel | null;
  determination: string | null;
};

@Injectable()
export class DirectoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly images: ImagesService,
  ) {}

  private miracleFilter(params: MiracleListParams): MiracleFilter {
    return {
      q: (params.q ?? '').trim(),
      standing: parseStandings(params.standing),
      level: parseLevels(params.level),
      country: parseCountry(params.country),
      bbox: parseBoundingBox(params.bbox),
      hasLocation: parseBool(params.hasLocation),
    };
  }

  /** Rows sorted by display label, then id: stable and readable. */
  private miracleRows(
    filter: MiracleFilter,
    locale: string,
    page: { limit: number; offset: number },
  ): Promise<MiracleRow[]> {
    return this.prisma.$queryRaw<MiracleRow[]>`
      SELECT * FROM (
        SELECT
          m.id,
          ${translated('miracle', Prisma.sql`m.id`, 'title', locale)} AS label,
          ${translated('miracle', Prisma.sql`m.id`, 'summary', locale)} AS snippet,
          ${translated('miracle', Prisma.sql`m.id`, 'placeName', locale)} AS "placeName",
          m."approxDate",
          m."countryCode",
          m.latitude::float8 AS latitude,
          m.longitude::float8 AS longitude,
          m."locationPrecision"::text AS "locationPrecision",
          cur.standing,
          cur.level,
          cur.determination
        FROM "Miracle" m
        LEFT JOIN (${CURRENT_RECOGNITION}) cur ON cur."miracleId" = m.id
        WHERE ${miracleConditions(filter)}
      ) x
      ORDER BY lower(COALESCE(x.label, x.id)), x.id
      LIMIT ${page.limit} OFFSET ${page.offset}
    `;
  }

  private async miracleCount(filter: MiracleFilter): Promise<number> {
    const rows = await this.prisma.$queryRaw<{ count: bigint }[]>`
      SELECT COUNT(*)::bigint AS count
      FROM "Miracle" m
      LEFT JOIN (${CURRENT_RECOGNITION}) cur ON cur."miracleId" = m.id
      WHERE ${miracleConditions(filter)}
    `;
    return Number(rows[0]?.count ?? 0);
  }

  async listMiracles(params: MiracleListParams): Promise<MiracleListResponse> {
    const locale = normalizeContentLocale(params.locale);
    const filter = this.miracleFilter(params);
    const limit = clampLimit(params.limit);
    const offset = clampOffset(params.offset);

    const [total, rows] = await Promise.all([
      this.miracleCount(filter),
      this.miracleRows(filter, locale, { limit, offset }),
    ]);

    const images = await this.images.titleImages(
      'miracle',
      rows.map((row) => row.id),
      locale,
    );
    const items: MiracleListItem[] = rows.map((row) => ({
      id: row.id,
      label: row.label ?? row.id,
      snippet: row.snippet,
      approxDate: row.approxDate,
      placeName: row.placeName,
      countryCode: row.countryCode,
      location:
        row.latitude !== null && row.longitude !== null && row.locationPrecision
          ? {
              latitude: row.latitude,
              longitude: row.longitude,
              precision: row.locationPrecision,
            }
          : null,
      standing: row.standing,
      approvalLevel: row.level,
      determination: row.determination,
      image: images.get(row.id) ?? null,
    }));

    return {
      locale,
      q: filter.q,
      standing: filter.standing,
      level: filter.level,
      country: filter.country,
      items,
      total,
      limit,
      offset,
    };
  }

  /** Located miracles for the map, capped and honest about the cap. */
  async miraclePoints(params: MiracleListParams): Promise<MiraclePointsResponse> {
    const locale = normalizeContentLocale(params.locale);
    const filter = { ...this.miracleFilter(params), hasLocation: true };

    const [total, rows] = await Promise.all([
      this.miracleCount(filter),
      this.miracleRows(filter, locale, { limit: MIRACLE_POINTS_MAX, offset: 0 }),
    ]);

    const images = await this.images.titleImages(
      'miracle',
      rows.map((row) => row.id),
      locale,
    );
    const items: MiraclePoint[] = rows
      .filter(
        (row): row is MiracleRow & {
          latitude: number;
          longitude: number;
          locationPrecision: LocationPrecision;
        } =>
          row.latitude !== null &&
          row.longitude !== null &&
          row.locationPrecision !== null,
      )
      .map((row) => ({
        id: row.id,
        label: row.label ?? row.id,
        placeName: row.placeName,
        latitude: row.latitude,
        longitude: row.longitude,
        precision: row.locationPrecision,
        standing: row.standing,
        approvalLevel: row.level,
        image: images.get(row.id) ?? null,
      }));

    return { locale, items, total, truncated: total > items.length };
  }

  async listSaints(params: SaintListParams): Promise<SaintListResponse> {
    const locale = normalizeContentLocale(params.locale);
    const q = (params.q ?? '').trim();
    const limit = clampLimit(params.limit);
    const offset = clampOffset(params.offset);

    const conds: Prisma.Sql[] = [
      Prisma.sql`s.status = 'published'`,
      Prisma.sql`s."deletedAt" IS NULL`,
    ];
    if (q) conds.push(matchesQuery('saint', Prisma.sql`s.id`, q));
    const where = Prisma.join(conds, ' AND ');

    const [countRows, rows] = await Promise.all([
      this.prisma.$queryRaw<{ count: bigint }[]>`
        SELECT COUNT(*)::bigint AS count FROM "Saint" s WHERE ${where}
      `,
      this.prisma.$queryRaw<
        Array<{
          id: string;
          label: string | null;
          snippet: string | null;
          deathYear: number | null;
          deathYearApprox: boolean | null;
          miracleCount: number;
        }>
      >`
        SELECT * FROM (
          SELECT
            s.id,
            ${translated('saint', Prisma.sql`s.id`, 'name', locale)} AS label,
            ${translated('saint', Prisma.sql`s.id`, 'shortBio', locale)} AS snippet,
            s."deathYear",
            s."deathYearApprox",
            (
              SELECT COUNT(DISTINCT e."toId")::int
              FROM "Edge" e
              JOIN "Miracle" mm ON mm.id = e."toId"
                AND mm.status = 'published' AND mm."deletedAt" IS NULL
              WHERE e.type = 'saint_miracle'
                AND e."fromId" = s.id
                AND e."deletedAt" IS NULL
            ) AS "miracleCount"
          FROM "Saint" s
          WHERE ${where}
        ) x
        ORDER BY lower(COALESCE(x.label, x.id)), x.id
        LIMIT ${limit} OFFSET ${offset}
      `,
    ]);

    const images = await this.images.titleImages(
      'saint',
      rows.map((row) => row.id),
      locale,
    );
    return {
      locale,
      q,
      items: rows.map((row) => ({
        id: row.id,
        label: row.label ?? row.id,
        snippet: row.snippet,
        deathYear: row.deathYear,
        deathYearApprox: row.deathYearApprox,
        miracleCount: row.miracleCount,
        image: images.get(row.id) ?? null,
      })),
      total: Number(countRows[0]?.count ?? 0),
      limit,
      offset,
    };
  }
}
