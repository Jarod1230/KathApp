import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { PublishStatus, Role, SuggestionStatus } from '@prisma/client';
import type { AuthUser } from '@kathapp/shared';
import { SuggestionsService } from '../../src/suggestions/suggestions.service';
import type { PrismaService } from '../../src/prisma/prisma.service';
import {
  disconnect,
  hasTestDatabase,
  migrateTestSchema,
  prisma,
  resetDomainTables,
} from './db';
import { seedCitation, seedMiracle, seedSource } from './fixtures';

/**
 * ADR 0006 write path: location fields on a miracle, and recognitions.
 * Synthetic data only; coordinates are arbitrary numbers.
 */
describe.skipIf(!hasTestDatabase)('SuggestionsService location and recognition', () => {
  let service: SuggestionsService;
  let reviewer: AuthUser;

  beforeAll(() => {
    migrateTestSchema();
    service = new SuggestionsService(prisma() as unknown as PrismaService);
  }, 60_000);

  beforeEach(async () => {
    await resetDomainTables();
    const row = await prisma().user.create({
      data: { email: 'reviewer@example.org', role: Role.reviewer },
    });
    reviewer = { id: row.id, email: row.email, role: 'reviewer' };
  });

  afterAll(async () => {
    await disconnect();
  });

  async function suggest(
    entityType: 'miracle' | 'recognition',
    payload: Record<string, unknown>,
  ): Promise<string> {
    const row = await prisma().suggestion.create({
      data: {
        entityType,
        status: SuggestionStatus.submitted,
        schemaVersion: 1,
        payload: payload as object,
        submittedByUserId: reviewer.id,
      },
    });
    return row.id;
  }

  const miracleCreate = (fields: Record<string, unknown>) =>
    suggest('miracle', { kind: 'entity', entityType: 'miracle', fields });

  describe('miracle location', () => {
    it('stores a valid location on create', async () => {
      const id = await miracleCreate({
        latitude: 10.123456,
        longitude: -20.5,
        locationPrecision: 'locality',
        countryCode: 'XX',
      });

      await service.accept(reviewer, id);

      const row = await prisma().miracle.findFirstOrThrow();
      expect(Number(row.latitude)).toBe(10.123456);
      expect(Number(row.longitude)).toBe(-20.5);
      expect(row.locationPrecision).toBe('locality');
      expect(row.countryCode).toBe('XX');
    });

    const invalid: Array<[string, Record<string, unknown>]> = [
      ['a latitude without longitude', { latitude: 1, locationPrecision: 'exact' }],
      ['coordinates without precision', { latitude: 1, longitude: 1 }],
      ['an out-of-range latitude', { latitude: 91, longitude: 1, locationPrecision: 'exact' }],
      ['an unknown precision', { latitude: 1, longitude: 1, locationPrecision: 'street' }],
      ['a lower-case country code', { countryCode: 'xx' }],
      ['a coordinate given as string', { latitude: '1', longitude: 1, locationPrecision: 'exact' }],
    ];

    for (const [why, fields] of invalid) {
      it(`refuses ${why} as a readable 400 and leaves the suggestion open`, async () => {
        const id = await miracleCreate(fields);

        // A 400, not whatever the database constraint would raise: the
        // constraint is the backstop, not the message a contributor reads.
        await expect(service.accept(reviewer, id)).rejects.toBeInstanceOf(
          BadRequestException,
        );

        expect(await prisma().miracle.count()).toBe(0);
        const s = await prisma().suggestion.findUniqueOrThrow({ where: { id } });
        expect(s.status).toBe(SuggestionStatus.submitted);
      });
    }

    it('validates an update against the stored values, not the payload alone', async () => {
      // Only latitude in the payload, but the stored longitude makes it a pair.
      const miracleId = await seedMiracle({
        status: PublishStatus.draft,
        latitude: 1,
        longitude: 2,
        locationPrecision: 'exact',
      });
      const ok = await suggest('miracle', {
        kind: 'entity',
        entityType: 'miracle',
        entityId: miracleId,
        fields: { latitude: 5 },
      });
      await service.accept(reviewer, ok);
      expect(
        Number((await prisma().miracle.findUniqueOrThrow({ where: { id: miracleId } })).latitude),
      ).toBe(5);

      // Clearing only the longitude would leave a half pair.
      const bad = await suggest('miracle', {
        kind: 'entity',
        entityType: 'miracle',
        entityId: miracleId,
        fields: { longitude: null },
      });
      await expect(service.accept(reviewer, bad)).rejects.toThrow();
    });

    it('is backed by a database constraint as well', async () => {
      await expect(
        prisma().miracle.create({ data: { latitude: 1, locationPrecision: 'exact' } }),
      ).rejects.toThrow();
      await expect(
        prisma().miracle.create({ data: { latitude: 1, longitude: 1 } }),
      ).rejects.toThrow();
      await expect(prisma().miracle.create({ data: { countryCode: 'x1' } })).rejects.toThrow();
    });
  });

  describe('recognition', () => {
    async function base() {
      const miracleId = await seedMiracle({ status: PublishStatus.draft });
      const sourceId = await seedSource({ status: PublishStatus.draft });
      return { miracleId, sourceId };
    }

    it('creates a recognition with a new citation pointing back at it', async () => {
      const { miracleId, sourceId } = await base();
      const id = await suggest('recognition', {
        kind: 'recognition',
        miracleId,
        track: 'other',
        standing: 'under_examination',
        determination: 'stub formula',
        citation: { sourceId, locus: 'p. 1 (stub)' },
        translations: [{ locale: 'de', field: 'authority', value: 'Stub authority' }],
      });

      const accepted = await service.accept(reviewer, id);

      const recognition = await prisma().recognition.findFirstOrThrow();
      const citation = await prisma().citation.findUniqueOrThrow({
        where: { id: recognition.citationId },
      });
      expect(recognition.miracleId).toBe(miracleId);
      expect(recognition.status).toBe(PublishStatus.draft);
      expect(citation.entityType).toBe('recognition');
      expect(citation.entityId).toBe(recognition.id);
      expect(accepted.entityId).toBe(recognition.id);
      expect(
        await prisma().translation.count({
          where: { entityType: 'recognition', entityId: recognition.id },
        }),
      ).toBe(1);
    });

    it('accepts an existing citation', async () => {
      const { miracleId, sourceId } = await base();
      const citationId = await seedCitation({
        sourceId,
        entityType: 'miracle',
        entityId: miracleId,
      });
      const id = await suggest('recognition', {
        kind: 'recognition',
        miracleId,
        track: 'other',
        standing: 'approved',
        citationId,
      });

      await service.accept(reviewer, id);

      expect((await prisma().recognition.findFirstOrThrow()).citationId).toBe(citationId);
    });

    it('stores the authority level, and null when the suggestion leaves it out', async () => {
      const { miracleId, sourceId } = await base();
      const withLevel = await suggest('recognition', {
        kind: 'recognition',
        miracleId,
        track: 'other',
        standing: 'approved',
        authorityLevel: 'diocesan',
        citation: { sourceId, locus: 'p. 1 (stub)' },
      });
      const without = await suggest('recognition', {
        kind: 'recognition',
        miracleId,
        track: 'other',
        standing: 'approved',
        citation: { sourceId, locus: 'p. 2 (stub)' },
      });

      const a = await service.accept(reviewer, withLevel);
      const b = await service.accept(reviewer, without);

      const level = async (rid: string | null | undefined) =>
        (await prisma().recognition.findUniqueOrThrow({ where: { id: rid ?? '' } }))
          .authorityLevel;
      expect(await level(a.entityId)).toBe('diocesan');
      expect(await level(b.entityId)).toBeNull();
    });

    const refusals: Array<[string, (b: { miracleId: string; sourceId: string }) => Promise<Record<string, unknown>>]> = [
      ['no citation at all', async ({ miracleId }) => ({ miracleId })],
      [
        'both a new and an existing citation',
        async ({ miracleId, sourceId }) => ({
          miracleId,
          citation: { sourceId, locus: 'x' },
          citationId: await seedCitation({ sourceId, entityType: 'miracle', entityId: miracleId }),
        }),
      ],
      [
        'a miracle that does not exist',
        async ({ sourceId }) => ({ miracleId: 'nope', citation: { sourceId, locus: 'x' } }),
      ],
      [
        'a soft-deleted miracle',
        async ({ sourceId }) => ({
          miracleId: await seedMiracle({ deleted: true }),
          citation: { sourceId, locus: 'x' },
        }),
      ],
      [
        'a citation id that does not exist',
        async ({ miracleId }) => ({ miracleId, citationId: 'nope' }),
      ],
      [
        'a citation whose source is soft-deleted',
        async ({ miracleId }) => {
          const deletedSource = await seedSource({ deleted: true });
          return {
            miracleId,
            citationId: await seedCitation({
              sourceId: deletedSource,
              entityType: 'miracle',
              entityId: miracleId,
            }),
          };
        },
      ],
      [
        'a new citation on a soft-deleted source',
        async ({ miracleId }) => ({
          miracleId,
          citation: { sourceId: await seedSource({ deleted: true }), locus: 'x' },
        }),
      ],
      [
        'an unknown standing',
        async ({ miracleId, sourceId }) => ({
          miracleId,
          standing: 'verified',
          citation: { sourceId, locus: 'x' },
        }),
      ],
      [
        'an unknown authority level',
        async ({ miracleId, sourceId }) => ({
          miracleId,
          authorityLevel: 'parish',
          citation: { sourceId, locus: 'x' },
        }),
      ],
      [
        'a cause of saints decided by a bishop alone',
        async ({ miracleId, sourceId }) => ({
          miracleId,
          track: 'cause_of_saints',
          authorityLevel: 'diocesan',
          citation: { sourceId, locus: 'x' },
        }),
      ],
      [
        'an unknown track',
        async ({ miracleId, sourceId }) => ({
          miracleId,
          track: 'rumour',
          citation: { sourceId, locus: 'x' },
        }),
      ],
    ];

    for (const [why, build] of refusals) {
      it(`refuses ${why} and writes nothing`, async () => {
        const b = await base();
        const citationsBefore = await prisma().citation.count();
        const id = await suggest('recognition', {
          kind: 'recognition',
          track: 'other',
          standing: 'approved',
          ...(await build(b)),
        });
        const citationsSeeded = await prisma().citation.count();

        await expect(service.accept(reviewer, id)).rejects.toThrow();

        expect(await prisma().recognition.count()).toBe(0);
        // A citation created before the failure must roll back with it.
        expect(await prisma().citation.count()).toBe(Math.max(citationsBefore, citationsSeeded));
      });
    }
  });

  describe('publishing a miracle (ADR 0006, Nachtrag)', () => {
    it('publishes a miracle that has no linked saint', async () => {
      const sourceId = await seedSource();
      const id = await suggest('miracle', {
        kind: 'entity',
        entityType: 'miracle',
        fields: { status: 'published' },
        translations: [{ locale: 'de', field: 'title', value: 'Stub (dev)' }],
        citations: [{ sourceId, locus: 'p. 1 (stub)' }],
      });

      await service.accept(reviewer, id);

      expect((await prisma().miracle.findFirstOrThrow()).status).toBe(PublishStatus.published);
    });

    it('still refuses to publish a miracle without a citation', async () => {
      const id = await suggest('miracle', {
        kind: 'entity',
        entityType: 'miracle',
        fields: { status: 'published' },
        translations: [{ locale: 'de', field: 'title', value: 'Stub (dev)' }],
      });

      await expect(service.accept(reviewer, id)).rejects.toThrow();
      expect(await prisma().miracle.count()).toBe(0);
    });
  });
});
