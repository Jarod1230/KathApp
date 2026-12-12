import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  EdgeType,
  PublishStatus,
  RecognitionAuthority,
  RecognitionStanding,
  RecognitionTrack,
} from '@prisma/client';
import { DirectoryService } from '../../src/v1/directory.service';
import { ImagesService } from '../../src/v1/images.service';
import type { PrismaService } from '../../src/prisma/prisma.service';
import {
  disconnect,
  hasTestDatabase,
  migrateTestSchema,
  prisma,
  resetDomainTables,
} from './db';
import { seedEdge, seedMiracle, seedRecognition, seedSaint } from './fixtures';

/**
 * Fixtures are synthetic stubs. Coordinates are arbitrary numbers, not real
 * places, and labels are obviously not knowledge.
 */
const title = (value: string, locale = 'de') => [
  { locale, field: 'title', value },
];

describe.skipIf(!hasTestDatabase)('DirectoryService (integration)', () => {
  let service: DirectoryService;

  beforeAll(() => {
    migrateTestSchema();
    service = new DirectoryService(
      prisma() as unknown as PrismaService,
      new ImagesService(prisma() as unknown as PrismaService),
    );
  }, 60_000);

  beforeEach(async () => {
    await resetDomainTables();
  });

  afterAll(async () => {
    await disconnect();
  });

  describe('listMiracles', () => {
    it('lists published miracles without a query term', async () => {
      const a = await seedMiracle({ translations: title('Stub A') });
      const b = await seedMiracle({ translations: title('Stub B') });

      const result = await service.listMiracles({});

      expect(result.total).toBe(2);
      expect(result.items.map((i) => i.id)).toEqual([a, b]);
    });

    it('never lists a draft or soft-deleted miracle', async () => {
      await seedMiracle({ status: PublishStatus.draft, translations: title('Stub draft') });
      await seedMiracle({ deleted: true, translations: title('Stub deleted') });

      const result = await service.listMiracles({});

      expect(result.total).toBe(0);
      expect(result.items).toEqual([]);
    });

    it('sorts by the label in the requested locale, not by insertion order', async () => {
      // Written in the wrong order on purpose: insertion order and id order
      // must both disagree with the expected label order.
      const z = await seedMiracle({ translations: title('Zz stub') });
      const a = await seedMiracle({
        translations: [
          ...title('Yy stub', 'de'),
          ...title('Aa stub', 'en'),
        ],
      });

      const de = await service.listMiracles({ locale: 'de' });
      const en = await service.listMiracles({ locale: 'en' });

      expect(de.items.map((i) => i.id)).toEqual([a, z]);
      expect(de.items[0].label).toBe('Yy stub');
      expect(en.items[0].label).toBe('Aa stub');
    });

    it('reports total independent of the page and pages without overlap', async () => {
      for (let i = 0; i < 5; i++) {
        await seedMiracle({ translations: title(`Stub ${i}`) });
      }

      const seen: string[] = [];
      for (const offset of [0, 2, 4]) {
        const page = await service.listMiracles({ limit: 2, offset });
        expect(page.total).toBe(5);
        seen.push(...page.items.map((i) => i.id));
      }

      expect(new Set(seen).size).toBe(5);
    });

    it('filters by a query term in any locale', async () => {
      const hit = await seedMiracle({ translations: title('zzneedle stub', 'la') });
      await seedMiracle({ translations: title('Other stub') });

      const result = await service.listMiracles({ q: 'ZZNEEDLE' });

      expect(result.items.map((i) => i.id)).toEqual([hit]);
    });

    it('carries location, place name and country', async () => {
      await seedMiracle({
        latitude: 12.5,
        longitude: -7.25,
        locationPrecision: 'region',
        countryCode: 'XX',
        translations: [
          ...title('Stub'),
          { locale: 'de', field: 'placeName', value: 'Stub place' },
        ],
      });

      const [item] = (await service.listMiracles({})).items;

      expect(item.location).toEqual({
        latitude: 12.5,
        longitude: -7.25,
        precision: 'region',
      });
      expect(item.placeName).toBe('Stub place');
      expect(item.countryCode).toBe('XX');
    });
  });

  describe('current standing', () => {
    it('is the newest published recognition', async () => {
      const id = await seedMiracle({ translations: title('Stub') });
      // Newest inserted first, so insertion order disagrees with createdAt.
      await seedRecognition({
        miracleId: id,
        standing: RecognitionStanding.approved,
        determination: 'stub newer',
        createdAt: new Date('2020-01-02'),
      });
      await seedRecognition({
        miracleId: id,
        standing: RecognitionStanding.under_examination,
        createdAt: new Date('2020-01-01'),
      });

      const [item] = (await service.listMiracles({})).items;

      expect(item.standing).toBe('approved');
      expect(item.determination).toBe('stub newer');
    });

    it('is unknown when there is no recognition', async () => {
      await seedMiracle({ translations: title('Stub') });

      const [item] = (await service.listMiracles({})).items;

      expect(item.standing).toBeNull();
    });

    const hiddenHops: Array<[string, Partial<Parameters<typeof seedRecognition>[0]>]> = [
      ['the recognition is a draft', { status: PublishStatus.draft }],
      ['the recognition is soft-deleted', { deleted: true }],
      ['its citation is soft-deleted', { citationDeleted: true }],
      ['its source is a draft', { sourceStatus: PublishStatus.draft }],
      ['its source is soft-deleted', { sourceDeleted: true }],
    ];

    for (const [why, override] of hiddenHops) {
      it(`ignores a recognition when ${why}`, async () => {
        const id = await seedMiracle({ translations: title('Stub') });
        await seedRecognition({
          miracleId: id,
          standing: RecognitionStanding.approved,
          ...override,
        });

        const [item] = (await service.listMiracles({})).items;

        expect(item.standing).toBeNull();
        expect(
          (await service.listMiracles({ standing: 'approved' })).total,
        ).toBe(0);
      });
    }
  });

  describe('filters', () => {
    async function seedStandings() {
      const approved = await seedMiracle({ translations: title('Stub 1') });
      await seedRecognition({ miracleId: approved, standing: RecognitionStanding.approved });
      const examined = await seedMiracle({ translations: title('Stub 2') });
      await seedRecognition({
        miracleId: examined,
        standing: RecognitionStanding.under_examination,
      });
      const unknown = await seedMiracle({ translations: title('Stub 3') });
      return { approved, examined, unknown };
    }

    it('filters by one standing', async () => {
      const { approved } = await seedStandings();

      const result = await service.listMiracles({ standing: 'approved' });

      expect(result.items.map((i) => i.id)).toEqual([approved]);
      expect(result.standing).toEqual(['approved']);
    });

    it('filters by several standings, as array or comma list', async () => {
      const { approved, examined } = await seedStandings();

      const asArray = await service.listMiracles({
        standing: ['approved', 'under_examination'],
      });
      const asList = await service.listMiracles({
        standing: 'approved,under_examination',
      });

      expect(asArray.items.map((i) => i.id)).toEqual([approved, examined]);
      expect(asList.items.map((i) => i.id)).toEqual([approved, examined]);
    });

    it('filters for miracles with no known standing', async () => {
      const { unknown } = await seedStandings();

      const result = await service.listMiracles({ standing: 'unknown' });

      expect(result.items.map((i) => i.id)).toEqual([unknown]);
    });

    it('ignores unknown standing values instead of failing', async () => {
      await seedStandings();

      const result = await service.listMiracles({ standing: 'bogus' });

      expect(result.total).toBe(3);
      expect(result.standing).toEqual([]);
    });

    describe('approval level (ADR 0011)', () => {
      // Seeded in the reverse of the level order and with the cause of saints
      // carrying a diocesan authority, so neither insertion order nor the
      // stored authority alone gives the expected answer.
      async function seedLevels() {
        const diocesan = await seedMiracle({ translations: title('Stub 1') });
        await seedRecognition({
          miracleId: diocesan,
          standing: RecognitionStanding.approved,
          authorityLevel: RecognitionAuthority.diocesan,
        });
        const holySee = await seedMiracle({ translations: title('Stub 2') });
        await seedRecognition({
          miracleId: holySee,
          standing: RecognitionStanding.approved,
          authorityLevel: RecognitionAuthority.holy_see,
        });
        const saints = await seedMiracle({ translations: title('Stub 3') });
        await seedRecognition({
          miracleId: saints,
          standing: RecognitionStanding.approved,
          track: RecognitionTrack.cause_of_saints,
          authorityLevel: RecognitionAuthority.diocesan,
        });
        const unrecorded = await seedMiracle({ translations: title('Stub 4') });
        await seedRecognition({ miracleId: unrecorded, standing: RecognitionStanding.approved });
        const examined = await seedMiracle({ translations: title('Stub 5') });
        await seedRecognition({
          miracleId: examined,
          standing: RecognitionStanding.under_examination,
          authorityLevel: RecognitionAuthority.holy_see,
        });
        return { diocesan, holySee, saints, unrecorded, examined };
      }

      it('reports the level of an approval only', async () => {
        const ids = await seedLevels();

        const byId = new Map(
          (await service.listMiracles({})).items.map((i) => [i.id, i.approvalLevel]),
        );

        expect(byId.get(ids.diocesan)).toBe('diocesan');
        expect(byId.get(ids.holySee)).toBe('holy_see');
        expect(byId.get(ids.saints)).toBe('cause_of_saints');
        expect(byId.get(ids.unrecorded)).toBeNull();
        expect(byId.get(ids.examined)).toBeNull();
      });

      it('narrows approved to the given levels', async () => {
        const ids = await seedLevels();

        const result = await service.listMiracles({
          standing: 'approved',
          level: 'holy_see,cause_of_saints',
        });

        expect(result.items.map((i) => i.id)).toEqual([ids.holySee, ids.saints]);
        expect(result.level).toEqual(['holy_see', 'cause_of_saints']);
      });

      it('leaves the other standings alone', async () => {
        const ids = await seedLevels();

        const result = await service.listMiracles({
          standing: ['approved', 'under_examination'],
          level: 'diocesan',
        });

        expect(result.items.map((i) => i.id)).toEqual([ids.diocesan, ids.examined]);
      });

      it('selects approved miracles of those levels when no standing is given', async () => {
        const ids = await seedLevels();

        const list = await service.listMiracles({ level: 'diocesan' });

        expect(list.items.map((i) => i.id)).toEqual([ids.diocesan]);
      });

      it('ignores unknown level values', async () => {
        await seedLevels();

        const result = await service.listMiracles({ standing: 'approved', level: 'bogus' });

        expect(result.total).toBe(4);
        expect(result.level).toEqual([]);
      });
    });

    it('filters by country and ignores a malformed one', async () => {
      const x = await seedMiracle({ countryCode: 'XA', translations: title('Stub 1') });
      await seedMiracle({ countryCode: 'XB', translations: title('Stub 2') });

      expect((await service.listMiracles({ country: 'xa' })).items.map((i) => i.id)).toEqual([x]);
      expect((await service.listMiracles({ country: 'XAA' })).total).toBe(2);
    });

    it('filters by bounding box', async () => {
      const inside = await seedMiracle({ latitude: 10, longitude: 10, translations: title('Stub in') });
      await seedMiracle({ latitude: 10, longitude: 50, translations: title('Stub east') });
      await seedMiracle({ latitude: 60, longitude: 10, translations: title('Stub north') });
      await seedMiracle({ translations: title('Stub nowhere') });

      const result = await service.listMiracles({ bbox: '0,0,20,20' });

      expect(result.items.map((i) => i.id)).toEqual([inside]);
    });

    it('handles a bounding box across the antimeridian', async () => {
      const east = await seedMiracle({ latitude: 0, longitude: 175, translations: title('Stub 1') });
      const west = await seedMiracle({ latitude: 0, longitude: -175, translations: title('Stub 2') });
      await seedMiracle({ latitude: 0, longitude: 0, translations: title('Stub 3') });

      const result = await service.listMiracles({ bbox: '170,-10,-170,10' });

      expect(result.items.map((i) => i.id).sort()).toEqual([east, west].sort());
    });

    it('filters by presence of a location', async () => {
      const located = await seedMiracle({ latitude: 1, longitude: 1, translations: title('Stub 1') });
      const unlocated = await seedMiracle({ translations: title('Stub 2') });

      expect((await service.listMiracles({ hasLocation: 'true' })).items.map((i) => i.id)).toEqual([located]);
      expect((await service.listMiracles({ hasLocation: 'false' })).items.map((i) => i.id)).toEqual([unlocated]);
    });
  });

  describe('miraclePoints', () => {
    it('returns only located, published miracles with their standing', async () => {
      const located = await seedMiracle({
        latitude: 1.5,
        longitude: 2.5,
        locationPrecision: 'locality',
        translations: title('Stub'),
      });
      await seedRecognition({ miracleId: located, standing: RecognitionStanding.cautioned });
      await seedMiracle({ translations: title('Stub without place') });
      await seedMiracle({
        status: PublishStatus.draft,
        latitude: 3,
        longitude: 3,
        translations: title('Stub draft'),
      });

      const result = await service.miraclePoints({});

      expect(result.total).toBe(1);
      expect(result.truncated).toBe(false);
      expect(result.items).toEqual([
        {
          id: located,
          label: 'Stub',
          placeName: null,
          latitude: 1.5,
          longitude: 2.5,
          precision: 'locality',
          standing: 'cautioned',
          approvalLevel: null,
          image: null,
        },
      ]);
    });
  });

  describe('listSaints', () => {
    const name = (value: string) => [{ locale: 'de', field: 'name', value }];

    it('lists published saints sorted by name, without a query term', async () => {
      const b = await seedSaint({ translations: name('Bb stub') });
      const a = await seedSaint({ translations: name('Aa stub') });
      await seedSaint({ status: PublishStatus.draft, translations: name('Cc draft') });
      await seedSaint({ deleted: true, translations: name('Dd deleted') });

      const result = await service.listSaints({});

      expect(result.total).toBe(2);
      expect(result.items.map((i) => i.id)).toEqual([a, b]);
    });

    it('counts only published, live miracles through live edges', async () => {
      const saint = await seedSaint({ translations: name('Stub') });
      const published = await seedMiracle();
      const draft = await seedMiracle({ status: PublishStatus.draft });
      const deleted = await seedMiracle({ deleted: true });
      const viaDeletedEdge = await seedMiracle();
      for (const toId of [published, draft, deleted, viaDeletedEdge]) {
        await seedEdge({ type: EdgeType.saint_miracle, fromId: saint, toId });
      }
      await prisma().edge.updateMany({
        where: { toId: viaDeletedEdge },
        data: { deletedAt: new Date() },
      });

      const [item] = (await service.listSaints({})).items;

      expect(item.miracleCount).toBe(1);
    });

    it('filters by a query term', async () => {
      const hit = await seedSaint({ translations: name('zzneedle stub') });
      await seedSaint({ translations: name('Other stub') });

      const result = await service.listSaints({ q: 'zzneedle' });

      expect(result.items.map((i) => i.id)).toEqual([hit]);
    });
  });
});
