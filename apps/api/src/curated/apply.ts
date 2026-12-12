import {
  EdgeType,
  EntityType,
  LocationPrecision,
  Prisma,
  PrismaClient,
  PublishStatus,
  RecognitionAuthority,
  RecognitionStanding,
  RecognitionTrack,
} from '@prisma/client';
import { evaluatePublishGates } from '../suggestions/publish-gates';
import {
  validateDataset,
  type CuratedCitation,
  type CuratedDataset,
  type CuratedStatus,
  type Localized,
} from './dataset';
import { CURATED_ID_PREFIX, curatedId } from './ids';

/**
 * The entity types whose translations this import writes, and therefore the
 * only ones it may retire. Images have curated ids as well, but their alt texts
 * and captions belong to the image import (ADR 0007). `translate` accepts only
 * these types, so a new one cannot be written without being listed here.
 */
const TRANSLATED_TYPES = [
  EntityType.source,
  EntityType.saint,
  EntityType.miracle,
  EntityType.recognition,
  EntityType.citation,
] as const;
type TranslatedType = (typeof TRANSLATED_TYPES)[number];

export class CuratedImportError extends Error {
  constructor(readonly problems: string[]) {
    super(`Curated import rejected:\n- ${problems.join('\n- ')}`);
    this.name = 'CuratedImportError';
  }
}

export interface CuratedImportReport {
  sources: number;
  saints: number;
  miracles: number;
  recognitions: number;
  citations: number;
  edges: number;
  translations: number;
  /** Curated rows that were in the database but are no longer in the dataset. */
  softDeleted: number;
}

function status(s: CuratedStatus | undefined): PublishStatus {
  return s === 'draft' ? PublishStatus.draft : PublishStatus.published;
}

/**
 * Writes the curated dataset into the database, idempotently (ADR 0008).
 *
 * - Every row has an id derived from its key (`curatedId`). A second run
 *   updates in place; nothing is duplicated.
 * - A curated row that is no longer in the dataset is soft-deleted, never
 *   hard-deleted, so removing a wrong entry in a pull request removes it from
 *   the public site too.
 * - Rows the import did not create (no `cur_` prefix) are never touched.
 * - The whole run is one transaction. If any check fails, nothing is written.
 */
export async function applyDataset(
  prisma: PrismaClient,
  data: CuratedDataset,
  now: Date = new Date(),
): Promise<CuratedImportReport> {
  const problems = validateDataset(data);
  if (problems.length > 0) throw new CuratedImportError(problems);

  return prisma.$transaction(
    async (tx) => {
      const report: CuratedImportReport = {
        sources: 0,
        saints: 0,
        miracles: 0,
        recognitions: 0,
        citations: 0,
        edges: 0,
        translations: 0,
        softDeleted: 0,
      };
      const written = {
        source: new Set<string>(),
        saint: new Set<string>(),
        miracle: new Set<string>(),
        citation: new Set<string>(),
        recognition: new Set<string>(),
        edge: new Set<string>(),
      };
      /** entityType:entityId -> "locale:field" pairs the dataset sets. */
      const translationKeys = new Map<string, Set<string>>();

      const translate = async (
        entityType: TranslatedType,
        entityId: string,
        field: string,
        value: Partial<Localized> | undefined,
      ): Promise<void> => {
        const owner = `${entityType}:${entityId}`;
        let keys = translationKeys.get(owner);
        if (!keys) {
          keys = new Set();
          translationKeys.set(owner, keys);
        }
        if (!value) return;
        for (const locale of ['de', 'en'] as const) {
          const text = value[locale];
          // Quote translations exist only for the locales the source is not
          // in (ADR 0012); the missing one is left out, not written empty.
          if (text === undefined) continue;
          keys.add(`${locale}:${field}`);
          await tx.translation.upsert({
            where: {
              entityType_entityId_locale_field: { entityType, entityId, locale, field },
            },
            create: { entityType, entityId, locale, field, value: text },
            update: { value: text, deletedAt: null },
          });
          report.translations += 1;
        }
      };

      const cite = async (
        id: string,
        c: CuratedCitation,
        entityType: EntityType,
        entityId: string,
      ): Promise<string> => {
        const data = {
          sourceId: curatedId('source', c.source),
          locus: c.locus,
          excerpt: c.excerpt ?? null,
          excerptLatin: c.excerptLatin ?? null,
          entityType,
          entityId,
          deletedAt: null,
        };
        await tx.citation.upsert({
          where: { id },
          create: { id, ...data },
          update: data,
        });
        await translate(EntityType.citation, id, 'excerptTranslation', c.excerptTranslation);
        written.citation.add(id);
        report.citations += 1;
        return id;
      };

      // ---- Sources ------------------------------------------------------
      for (const s of data.sources) {
        const id = curatedId('source', s.key);
        const row = {
          status: status(s.status),
          language: s.language,
          author: s.author ?? null,
          year: s.year ?? null,
          url: s.url,
          shelfmark: null,
          deletedAt: null,
        };
        await tx.source.upsert({ where: { id }, create: { id, ...row }, update: row });
        await translate(EntityType.source, id, 'title', s.title);
        await translate(EntityType.source, id, 'notes', s.notes);
        written.source.add(id);
        report.sources += 1;
      }

      // ---- Saints -------------------------------------------------------
      for (const s of data.saints) {
        const id = curatedId('saint', s.key);
        const clash = await tx.saint.findFirst({
          where: { slug: s.key, NOT: { id } },
          select: { id: true },
        });
        if (clash) {
          throw new CuratedImportError([
            `saints.${s.key}: slug is already used by saint ${clash.id}, which the import does not own`,
          ]);
        }
        const row = {
          status: status(s.status),
          slug: s.key,
          feastNote: null,
          deathYear: s.deathYear ?? null,
          deathYearApprox: s.deathYearApprox ?? null,
          deletedAt: null,
        };
        await tx.saint.upsert({ where: { id }, create: { id, ...row }, update: row });
        await translate(EntityType.saint, id, 'name', s.name);
        await translate(EntityType.saint, id, 'shortBio', s.shortBio);
        for (const [j, c] of s.citations.entries()) {
          await cite(curatedId('citation', `saint-${s.key}-${j + 1}`), c, EntityType.saint, id);
        }
        written.saint.add(id);
        report.saints += 1;
      }

      // ---- Miracles, their recognitions and saint links ------------------
      for (const m of data.miracles) {
        const id = curatedId('miracle', m.key);
        const row = {
          status: status(m.status),
          approxDate: m.approxDate ?? null,
          latitude: m.location ? new Prisma.Decimal(m.location.latitude) : null,
          longitude: m.location ? new Prisma.Decimal(m.location.longitude) : null,
          locationPrecision: m.location
            ? (m.location.precision as LocationPrecision)
            : null,
          countryCode: m.countryCode ?? null,
          deletedAt: null,
        };
        await tx.miracle.upsert({ where: { id }, create: { id, ...row }, update: row });
        await translate(EntityType.miracle, id, 'title', m.title);
        await translate(EntityType.miracle, id, 'summary', m.summary);
        await translate(EntityType.miracle, id, 'placeName', m.placeName);
        for (const [j, c] of m.citations.entries()) {
          await cite(curatedId('citation', `miracle-${m.key}-${j + 1}`), c, EntityType.miracle, id);
        }

        for (const [j, r] of (m.recognitions ?? []).entries()) {
          const rid = curatedId('recognition', `${m.key}-${j + 1}`);
          const citationId = await cite(
            curatedId('citation', `recognition-${m.key}-${j + 1}`),
            r.citation,
            EntityType.recognition,
            rid,
          );
          // ADR 0006: the current standing is the newest createdAt. The
          // dataset lists recognitions oldest first, so createdAt is set from
          // that order on every run, not left to insertion time.
          const recognition = {
            status: status(r.status),
            miracleId: id,
            track: r.track as RecognitionTrack,
            standing: r.standing as RecognitionStanding,
            determination: r.determination ?? null,
            decidedOn: r.decidedOn ?? null,
            authorityLevel: r.authorityLevel as RecognitionAuthority,
            citationId,
            createdAt: new Date(now.getTime() + j),
            deletedAt: null,
          };
          await tx.recognition.upsert({
            where: { id: rid },
            create: { id: rid, ...recognition },
            update: recognition,
          });
          await translate(EntityType.recognition, rid, 'authority', r.authority);
          await translate(EntityType.recognition, rid, 'explanation', r.explanation);
          await translate(
            EntityType.recognition,
            rid,
            'determinationTranslation',
            r.determinationTranslation,
          );
          written.recognition.add(rid);
          report.recognitions += 1;
        }

        for (const link of m.saints ?? []) {
          const eid = curatedId('edge', `saint-miracle-${link.saint}-${m.key}`);
          const citationId = link.citation
            ? await cite(
                curatedId('citation', `edge-${link.saint}-${m.key}`),
                link.citation,
                EntityType.edge,
                eid,
              )
            : null;
          const edge = {
            type: EdgeType.saint_miracle,
            fromId: curatedId('saint', link.saint),
            toId: id,
            citationId,
            note: link.note ?? null,
            deletedAt: null,
          };
          await tx.edge.upsert({ where: { id: eid }, create: { id: eid, ...edge }, update: edge });
          written.edge.add(eid);
          report.edges += 1;
        }

        written.miracle.add(id);
        report.miracles += 1;
      }

      // ---- Retire what the dataset no longer contains ---------------------
      const stale = (ids: Set<string>) => ({
        id: { startsWith: CURATED_ID_PREFIX, notIn: [...ids] },
        deletedAt: null,
      });
      const retired = { deletedAt: now };
      report.softDeleted += (await tx.edge.updateMany({ where: stale(written.edge), data: retired })).count;
      report.softDeleted += (await tx.recognition.updateMany({ where: stale(written.recognition), data: retired })).count;
      report.softDeleted += (await tx.citation.updateMany({ where: stale(written.citation), data: retired })).count;
      report.softDeleted += (await tx.miracle.updateMany({ where: stale(written.miracle), data: retired })).count;
      report.softDeleted += (await tx.saint.updateMany({ where: stale(written.saint), data: retired })).count;
      report.softDeleted += (await tx.source.updateMany({ where: stale(written.source), data: retired })).count;

      // Translations of a curated entity that the dataset no longer sets, and
      // every translation of a curated entity that was just retired.
      const curatedTranslations = await tx.translation.findMany({
        where: {
          entityId: { startsWith: CURATED_ID_PREFIX },
          entityType: { in: [...TRANSLATED_TYPES] },
          deletedAt: null,
        },
        select: { id: true, entityType: true, entityId: true, locale: true, field: true },
      });
      const obsolete = curatedTranslations
        .filter((t) => {
          const keys = translationKeys.get(`${t.entityType}:${t.entityId}`);
          return !keys || !keys.has(`${t.locale}:${t.field}`);
        })
        .map((t) => t.id);
      if (obsolete.length > 0) {
        report.softDeleted += (
          await tx.translation.updateMany({ where: { id: { in: obsolete } }, data: retired })
        ).count;
      }

      // ---- Publish gates, as the Suggestion workflow applies them ---------
      const gateProblems: string[] = [];
      const gate = async (kind: 'saint' | 'miracle' | 'source', ids: Set<string>) => {
        for (const id of ids) {
          const rows =
            kind === 'saint'
              ? await tx.saint.findMany({ where: { id }, select: { status: true } })
              : kind === 'miracle'
                ? await tx.miracle.findMany({ where: { id }, select: { status: true } })
                : await tx.source.findMany({ where: { id }, select: { status: true } });
          if (rows[0]?.status !== PublishStatus.published) continue;
          const gates = await evaluatePublishGates(tx, kind, id);
          if (gates.length > 0) gateProblems.push(`${id}: ${gates.join(', ')}`);
        }
      };
      await gate('source', written.source);
      await gate('saint', written.saint);
      await gate('miracle', written.miracle);
      if (gateProblems.length > 0) throw new CuratedImportError(gateProblems);

      return report;
    },
    { timeout: 120_000, maxWait: 10_000 },
  );
}
