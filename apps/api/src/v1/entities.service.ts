import { Injectable, NotFoundException } from '@nestjs/common';
import {
  EDGE_ENDPOINT_KINDS,
  type CitationView,
  type EdgeChip,
  type EdgeType,
  type EntityDetailResponse,
  type LocationPrecision,
  type PublicEntityKind,
  type RecognitionAuthority,
  type RecognitionStanding,
  type RecognitionTrack,
  type RecognitionView,
  type ResolvedTranslationField,
  type SourceUsage,
} from '@kathapp/shared';
import {
  EntityType,
  EdgeType as PrismaEdgeType,
  PublishStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { normalizeContentLocale, pickLocaleValue } from './locale.util';
import { ImagesService } from './images.service';

const LABEL_FIELD: Record<PublicEntityKind, string> = {
  saint: 'name',
  miracle: 'title',
  source: 'title',
};

const BODY_FIELD: Record<PublicEntityKind, string> = {
  saint: 'shortBio',
  miracle: 'summary',
  source: 'notes',
};

function iso(d: Date | null | undefined): string | null {
  return d ? d.toISOString() : null;
}

type RelatedRef = { relatedEntityType: PublicEntityKind; relatedId: string };

function refKey(kind: PublicEntityKind, id: string): string {
  return `${kind}:${id}`;
}

function groupByEntity<T extends { entityId: string }>(
  rows: T[],
): Map<string, T[]> {
  const grouped = new Map<string, T[]>();
  for (const row of rows) {
    const bucket = grouped.get(row.entityId);
    if (bucket) bucket.push(row);
    else grouped.set(row.entityId, [row]);
  }
  return grouped;
}

function relatedKindForEdge(
  edgeType: PrismaEdgeType,
  selfKind: PublicEntityKind,
  fromId: string,
  toId: string,
  selfId: string,
): RelatedRef | null {
  const endpoints = EDGE_ENDPOINT_KINDS[edgeType as EdgeType];
  if (!endpoints) return null;

  if (selfKind === endpoints.from && fromId === selfId) {
    return { relatedEntityType: endpoints.to, relatedId: toId };
  }
  if (selfKind === endpoints.to && toId === selfId) {
    return { relatedEntityType: endpoints.from, relatedId: fromId };
  }
  return null;
}

@Injectable()
export class EntitiesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly images: ImagesService,
  ) {}

  async getDetail(
    kind: PublicEntityKind,
    id: string,
    localeRaw?: string,
  ): Promise<EntityDetailResponse> {
    const locale = normalizeContentLocale(localeRaw);
    const entity = await this.loadPublished(kind, id);
    if (!entity) {
      throw new NotFoundException(`${kind} not found`);
    }

    const translations = await this.prisma.translation.findMany({
      where: {
        deletedAt: null,
        entityType: kind as EntityType,
        entityId: id,
      },
      select: { locale: true, field: true, value: true },
    });

    const labelField = LABEL_FIELD[kind];
    const bodyField = BODY_FIELD[kind];
    const labelPick = pickLocaleValue(translations, labelField, locale);
    const bodyPick = pickLocaleValue(translations, bodyField, locale);

    const resolvedFields = new Map<string, ResolvedTranslationField>();
    for (const field of [labelField, bodyField]) {
      const picked = pickLocaleValue(translations, field, locale);
      if (picked) {
        resolvedFields.set(field, {
          field,
          value: picked.value,
          locale: picked.locale,
        });
      }
    }

    const citations = await this.loadCitations(kind, id, locale);
    const edges = await this.loadEdgeChips(kind, id, locale);

    const base: EntityDetailResponse = {
      entityType: kind,
      id,
      locale,
      status: 'published',
      label: labelPick?.value ?? id,
      body: bodyPick?.value ?? null,
      translations: [...resolvedFields.values()],
      citations,
      edges,
    };

    if (kind === 'saint' || kind === 'miracle') {
      base.images = await this.images.imagesOf(kind, id, locale);
    }

    if (kind === 'saint' && 'slug' in entity) {
      base.saint = {
        id: entity.id,
        status: entity.status,
        slug: entity.slug,
        feastNote: entity.feastNote,
        deathYear: entity.deathYear,
        deathYearApprox: entity.deathYearApprox,
        createdAt: entity.createdAt.toISOString(),
        updatedAt: entity.updatedAt.toISOString(),
        deletedAt: iso(entity.deletedAt),
      };
    } else if (kind === 'miracle' && 'approxDate' in entity) {
      const latitude = entity.latitude === null ? null : Number(entity.latitude);
      const longitude =
        entity.longitude === null ? null : Number(entity.longitude);
      const precision = entity.locationPrecision as LocationPrecision | null;
      base.miracle = {
        id: entity.id,
        status: entity.status,
        approxDate: entity.approxDate,
        latitude,
        longitude,
        locationPrecision: precision,
        countryCode: entity.countryCode,
        createdAt: entity.createdAt.toISOString(),
        updatedAt: entity.updatedAt.toISOString(),
        deletedAt: iso(entity.deletedAt),
      };
      base.location =
        latitude !== null && longitude !== null && precision
          ? { latitude, longitude, precision }
          : null;
      base.placeName =
        pickLocaleValue(translations, 'placeName', locale)?.value ?? null;
      base.recognitions = await this.loadRecognitions(id, locale);
    } else if (kind === 'source' && 'language' in entity) {
      base.source = {
        id: entity.id,
        status: entity.status,
        language: entity.language,
        author: entity.author,
        year: entity.year,
        shelfmark: entity.shelfmark,
        url: entity.url,
        createdAt: entity.createdAt.toISOString(),
        updatedAt: entity.updatedAt.toISOString(),
        deletedAt: iso(entity.deletedAt),
      };
      base.citedBy = await this.loadCitedBy(id, locale);
    }

    return base;
  }

  private async loadPublished(kind: PublicEntityKind, id: string) {
    const where = {
      id,
      status: PublishStatus.published,
      deletedAt: null,
    };
    if (kind === 'saint') return this.prisma.saint.findFirst({ where });
    if (kind === 'miracle') return this.prisma.miracle.findFirst({ where });
    return this.prisma.source.findFirst({ where });
  }

  private async loadCitations(
    kind: PublicEntityKind,
    id: string,
    locale: string,
  ): Promise<CitationView[]> {
    const rows = await this.prisma.citation.findMany({
      where: {
        deletedAt: null,
        entityType: kind as EntityType,
        entityId: id,
        // A citation is provenance. If its source is not published, the
        // citation has no verifiable backing and must not appear on a public
        // page — nor may the source's metadata (shelfmark, author, url) leak
        // through the attached chip.
        source: { deletedAt: null, status: PublishStatus.published },
      },
      include: { source: true },
      orderBy: { createdAt: 'asc' },
    });
    if (rows.length === 0) return [];

    const [titles, quoteTranslations] = await Promise.all([
      this.sourceTitles([...new Set(rows.map((row) => row.sourceId))], locale),
      this.excerptTranslations(
        rows.map((row) => row.id),
        locale,
      ),
    ]);

    return rows.map((row) => ({
      id: row.id,
      sourceId: row.sourceId,
      locus: row.locus,
      excerpt: row.excerpt,
      excerptLatin: row.excerptLatin,
      entityType: row.entityType,
      entityId: row.entityId,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      deletedAt: iso(row.deletedAt),
      source: row.source
        ? {
            id: row.source.id,
            language: row.source.language,
            author: row.source.author,
            year: row.source.year,
            shelfmark: row.source.shelfmark,
            url: row.source.url,
            status: row.source.status,
          }
        : null,
      sourceTitle: titles.get(row.sourceId) ?? null,
      excerptTranslation: quoteTranslations.get(row.id) ?? null,
    }));
  }

  /**
   * Published recognitions of a miracle, newest first (ADR 0006). The gate
   * follows the hop to the citation and on to its source: a recognition whose
   * provenance is not public is not shown, because a status without a visible
   * backing is exactly an unbacked domain claim.
   */
  private async loadRecognitions(
    miracleId: string,
    locale: string,
  ): Promise<RecognitionView[]> {
    const rows = await this.prisma.recognition.findMany({
      where: {
        miracleId,
        status: PublishStatus.published,
        deletedAt: null,
        citation: {
          deletedAt: null,
          source: { deletedAt: null, status: PublishStatus.published },
        },
      },
      include: { citation: { include: { source: true } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    if (rows.length === 0) return [];

    const [titles, authorities] = await Promise.all([
      this.sourceTitles(
        [...new Set(rows.map((row) => row.citation.sourceId))],
        locale,
      ),
      this.prisma.translation.findMany({
        where: {
          deletedAt: null,
          entityType: EntityType.recognition,
          entityId: { in: rows.map((row) => row.id) },
        },
        select: { entityId: true, locale: true, field: true, value: true },
      }),
    ]);
    const authorityRows = groupByEntity(authorities);
    const quoteTranslations = await this.excerptTranslations(
      rows.map((row) => row.citationId),
      locale,
    );

    return rows.map((row) => {
      const c = row.citation;
      return {
        id: row.id,
        track: row.track as RecognitionTrack,
        standing: row.standing as RecognitionStanding,
        determination: row.determination,
        decidedOn: row.decidedOn,
        authority:
          pickLocaleValue(authorityRows.get(row.id) ?? [], 'authority', locale)
            ?.value ?? null,
        explanation:
          pickLocaleValue(authorityRows.get(row.id) ?? [], 'explanation', locale)
            ?.value ?? null,
        determinationTranslation:
          authorityRows
            .get(row.id)
            ?.find((t) => t.locale === locale && t.field === 'determinationTranslation')
            ?.value ?? null,
        authorityLevel: (row.authorityLevel as RecognitionAuthority | null) ?? null,
        citation: {
          id: c.id,
          sourceId: c.sourceId,
          locus: c.locus,
          excerpt: c.excerpt,
          excerptLatin: c.excerptLatin,
          entityType: c.entityType,
          entityId: c.entityId,
          createdAt: c.createdAt.toISOString(),
          updatedAt: c.updatedAt.toISOString(),
          deletedAt: iso(c.deletedAt),
          source: {
            id: c.source.id,
            language: c.source.language,
            author: c.source.author,
            year: c.source.year,
            shelfmark: c.source.shelfmark,
            url: c.source.url,
            status: c.source.status,
          },
          sourceTitle: titles.get(c.sourceId) ?? null,
          excerptTranslation: quoteTranslations.get(c.id) ?? null,
        },
      };
    });
  }

  /**
   * ADR 0009: where published saints and miracles cite a source. The publish
   * gate follows every hop: the citation, the owning saint or miracle, and for
   * a recognition both the recognition and its miracle. Edge citations are
   * left out; they back a link, not an entry.
   */
  private async loadCitedBy(
    sourceId: string,
    locale: string,
  ): Promise<SourceUsage[]> {
    const live = { deletedAt: null, status: PublishStatus.published };
    const [direct, recognitions] = await Promise.all([
      this.prisma.citation.findMany({
        where: {
          sourceId,
          deletedAt: null,
          entityType: { in: [EntityType.saint, EntityType.miracle] },
          entityId: { not: null },
        },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.recognition.findMany({
        where: {
          ...live,
          miracle: live,
          citation: { sourceId, deletedAt: null },
        },
        include: { citation: true },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    const saintIds = direct
      .filter((c) => c.entityType === EntityType.saint)
      .map((c) => c.entityId!);
    const miracleIds = [
      ...direct
        .filter((c) => c.entityType === EntityType.miracle)
        .map((c) => c.entityId!),
      ...recognitions.map((r) => r.miracleId),
    ];
    const [saints, miracles] = await Promise.all([
      this.prisma.saint.findMany({
        where: { ...live, id: { in: [...new Set(saintIds)] } },
        select: { id: true },
      }),
      this.prisma.miracle.findMany({
        where: { ...live, id: { in: [...new Set(miracleIds)] } },
        select: { id: true },
      }),
    ]);
    const published = new Set([
      ...saints.map((s) => refKey('saint', s.id)),
      ...miracles.map((m) => refKey('miracle', m.id)),
    ]);

    const usages: (Omit<SourceUsage, 'label'> & { citationId: string })[] = [];
    for (const c of direct) {
      const entityType =
        c.entityType === EntityType.saint ? 'saint' : 'miracle';
      if (!published.has(refKey(entityType, c.entityId!))) continue;
      usages.push({
        entityType,
        id: c.entityId!,
        locus: c.locus,
        excerpt: c.excerpt,
        viaRecognition: false,
        citationId: c.id,
      });
    }
    for (const r of recognitions) {
      if (!published.has(refKey('miracle', r.miracleId))) continue;
      usages.push({
        entityType: 'miracle',
        id: r.miracleId,
        locus: r.citation.locus,
        excerpt: r.citation.excerpt,
        viaRecognition: true,
        citationId: r.citation.id,
      });
    }
    if (usages.length === 0) return [];

    const labels = await this.prisma.translation.findMany({
      where: {
        deletedAt: null,
        OR: [
          {
            entityType: EntityType.saint,
            field: 'name',
            entityId: { in: saints.map((s) => s.id) },
          },
          {
            entityType: EntityType.miracle,
            field: 'title',
            entityId: { in: miracles.map((m) => m.id) },
          },
        ],
      },
      select: {
        entityType: true,
        entityId: true,
        locale: true,
        field: true,
        value: true,
      },
    });
    const byOwner = new Map<string, typeof labels>();
    for (const row of labels) {
      const key = refKey(row.entityType as PublicEntityKind, row.entityId);
      const bucket = byOwner.get(key);
      if (bucket) bucket.push(row);
      else byOwner.set(key, [row]);
    }

    const quoteTranslations = await this.excerptTranslations(
      usages.map((u) => u.citationId),
      locale,
    );

    return usages
      .map(({ citationId, ...u }) => {
        const rows = byOwner.get(refKey(u.entityType, u.id)) ?? [];
        const field = u.entityType === 'saint' ? 'name' : 'title';
        return {
          ...u,
          label: pickLocaleValue(rows, field, locale)?.value ?? u.id,
          excerptTranslation: quoteTranslations.get(citationId) ?? null,
        };
      })
      .sort(
        (a, b) =>
          a.label.localeCompare(b.label, locale) ||
          a.locus.localeCompare(b.locus),
      );
  }

  /**
   * ADR 0012 (Nachtrag): translations of quoted excerpts, by citation id, in
   * the exact locale only. The fallback chain would "translate" an English
   * quote into English on an English page.
   */
  private async excerptTranslations(
    citationIds: string[],
    locale: string,
  ): Promise<Map<string, string>> {
    if (citationIds.length === 0) return new Map();
    const rows = await this.prisma.translation.findMany({
      where: {
        deletedAt: null,
        entityType: EntityType.citation,
        entityId: { in: [...new Set(citationIds)] },
        field: 'excerptTranslation',
        locale,
      },
      select: { entityId: true, value: true },
    });
    return new Map(rows.map((row) => [row.entityId, row.value]));
  }

  /** One translation query for every cited source, not one per citation. */
  private async sourceTitles(
    sourceIds: string[],
    locale: string,
  ): Promise<Map<string, string>> {
    const rows = await this.prisma.translation.findMany({
      where: {
        deletedAt: null,
        entityType: EntityType.source,
        entityId: { in: sourceIds },
      },
      select: { entityId: true, locale: true, field: true, value: true },
    });

    const grouped = groupByEntity(rows);
    const titles = new Map<string, string>();
    for (const sourceId of sourceIds) {
      const picked = pickLocaleValue(grouped.get(sourceId) ?? [], 'title', locale);
      if (picked) titles.set(sourceId, picked.value);
    }
    return titles;
  }

  private async loadEdgeChips(
    kind: PublicEntityKind,
    id: string,
    locale: string,
  ): Promise<EdgeChip[]> {
    const edges = await this.prisma.edge.findMany({
      where: { deletedAt: null, OR: [{ fromId: id }, { toId: id }] },
      orderBy: { createdAt: 'asc' },
    });

    const candidates = edges
      .map((edge) => ({
        edge,
        related: relatedKindForEdge(
          edge.type,
          kind,
          edge.fromId,
          edge.toId,
          id,
        ),
      }))
      .filter(
        (c): c is { edge: (typeof edges)[number]; related: RelatedRef } =>
          c.related !== null,
      );
    if (candidates.length === 0) return [];

    const published = await this.publishedIds(candidates.map((c) => c.related));
    const visible = candidates.filter((c) =>
      published.has(refKey(c.related.relatedEntityType, c.related.relatedId)),
    );
    if (visible.length === 0) return [];

    const labels = await this.relatedLabels(
      visible.map((c) => c.related),
      locale,
    );

    return visible.map(({ edge, related }) => ({
      id: edge.id,
      type: edge.type as EdgeType,
      relatedEntityType: related.relatedEntityType,
      relatedId: related.relatedId,
      label:
        labels.get(refKey(related.relatedEntityType, related.relatedId)) ??
        related.relatedId,
      citationId: edge.citationId,
      note: edge.note,
    }));
  }

  /** At most one query per entity kind present, never one per edge. */
  private async publishedIds(refs: RelatedRef[]): Promise<Set<string>> {
    const byKind = new Map<PublicEntityKind, string[]>();
    for (const ref of refs) {
      const bucket = byKind.get(ref.relatedEntityType);
      if (bucket) bucket.push(ref.relatedId);
      else byKind.set(ref.relatedEntityType, [ref.relatedId]);
    }

    const found = new Set<string>();
    for (const [kind, ids] of byKind) {
      const where = {
        id: { in: [...new Set(ids)] },
        status: PublishStatus.published,
        deletedAt: null,
      };
      const rows =
        kind === 'saint'
          ? await this.prisma.saint.findMany({ where, select: { id: true } })
          : kind === 'miracle'
            ? await this.prisma.miracle.findMany({ where, select: { id: true } })
            : await this.prisma.source.findMany({ where, select: { id: true } });
      for (const row of rows) found.add(refKey(kind, row.id));
    }
    return found;
  }

  /** One translation query for every related entity, not one per edge. */
  private async relatedLabels(
    refs: RelatedRef[],
    locale: string,
  ): Promise<Map<string, string>> {
    const rows = await this.prisma.translation.findMany({
      where: {
        deletedAt: null,
        OR: refs.map((ref) => ({
          entityType: ref.relatedEntityType as EntityType,
          entityId: ref.relatedId,
        })),
      },
      select: {
        entityType: true,
        entityId: true,
        locale: true,
        field: true,
        value: true,
      },
    });

    const grouped = new Map<string, typeof rows>();
    for (const row of rows) {
      const key = `${row.entityType}:${row.entityId}`;
      const bucket = grouped.get(key);
      if (bucket) bucket.push(row);
      else grouped.set(key, [row]);
    }

    const labels = new Map<string, string>();
    for (const ref of refs) {
      const key = refKey(ref.relatedEntityType, ref.relatedId);
      const picked = pickLocaleValue(
        grouped.get(key) ?? [],
        LABEL_FIELD[ref.relatedEntityType],
        locale,
      );
      if (picked) labels.set(key, picked.value);
    }
    return labels;
  }
}
