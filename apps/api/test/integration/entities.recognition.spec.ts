import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PublishStatus, RecognitionStanding } from '@prisma/client';
import { EntitiesService } from '../../src/v1/entities.service';
import { ImagesService } from '../../src/v1/images.service';
import type { PrismaService } from '../../src/prisma/prisma.service';
import {
  disconnect,
  hasTestDatabase,
  migrateTestSchema,
  prisma,
  resetDomainTables,
} from './db';
import { seedMiracle, seedRecognition } from './fixtures';

/** ADR 0006 on the miracle detail page. Synthetic data only. */
describe.skipIf(!hasTestDatabase)('EntitiesService miracle location and recognitions', () => {
  let service: EntitiesService;

  beforeAll(() => {
    migrateTestSchema();
    service = new EntitiesService(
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

  it('serves location, precision and the localized place name', async () => {
    const id = await seedMiracle({
      latitude: -33.5,
      longitude: 151.25,
      locationPrecision: 'region',
      countryCode: 'XX',
      translations: [
        { locale: 'en', field: 'placeName', value: 'Stub place en' },
        { locale: 'de', field: 'placeName', value: 'Stub Ort de' },
      ],
    });

    const detail = await service.getDetail('miracle', id, 'en');

    expect(detail.location).toEqual({
      latitude: -33.5,
      longitude: 151.25,
      precision: 'region',
    });
    expect(detail.placeName).toBe('Stub place en');
    expect(detail.miracle?.countryCode).toBe('XX');
  });

  it('serves a null location when none is recorded', async () => {
    const id = await seedMiracle();

    const detail = await service.getDetail('miracle', id, 'de');

    expect(detail.location).toBeNull();
    expect(detail.recognitions).toEqual([]);
  });

  it('lists published recognitions newest first, with authority and citation', async () => {
    const id = await seedMiracle();
    const older = await seedRecognition({
      miracleId: id,
      standing: RecognitionStanding.under_examination,
      createdAt: new Date('2001-01-01'),
    });
    const newer = await seedRecognition({
      miracleId: id,
      standing: RecognitionStanding.approved,
      determination: 'stub formula',
      authorityLevel: 'holy_see',
      createdAt: new Date('2002-01-01'),
      authority: [
        { locale: 'de', field: 'authority', value: 'Stub authority' },
        { locale: 'en', field: 'explanation', value: 'Stub explanation (en)' },
        { locale: 'de', field: 'explanation', value: 'Stub-Erklärung (de)' },
      ],
    });

    const detail = await service.getDetail('miracle', id, 'de');

    expect(detail.recognitions?.map((r) => r.id)).toEqual([newer, older]);
    expect(detail.recognitions?.[0]).toMatchObject({
      standing: 'approved',
      determination: 'stub formula',
      authority: 'Stub authority',
      explanation: 'Stub-Erklärung (de)',
      authorityLevel: 'holy_see',
    });
    expect(detail.recognitions?.[1].authorityLevel).toBeNull();
    expect(detail.recognitions?.[1].explanation).toBeNull();
    expect(detail.recognitions?.[0].citation.locus).toBe('p. 1 (stub)');
  });

  const hidden: Array<[string, Partial<Parameters<typeof seedRecognition>[0]>]> = [
    ['a draft recognition', { status: PublishStatus.draft }],
    ['a soft-deleted recognition', { deleted: true }],
    ['a recognition with a soft-deleted citation', { citationDeleted: true }],
    ['a recognition whose source is a draft', { sourceStatus: PublishStatus.draft }],
    ['a recognition whose source is soft-deleted', { sourceDeleted: true }],
  ];

  for (const [what, override] of hidden) {
    it(`does not serve ${what}`, async () => {
      const id = await seedMiracle();
      await seedRecognition({
        miracleId: id,
        standing: RecognitionStanding.approved,
        ...override,
      });

      const detail = await service.getDetail('miracle', id, 'de');

      expect(detail.recognitions).toEqual([]);
    });
  }
});
