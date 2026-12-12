import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { EntityType, PublishStatus, RecognitionStanding } from '@prisma/client';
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
import {
  seedCitation,
  seedMiracle,
  seedRecognition,
  seedSaint,
  seedSource,
} from './fixtures';

/** ADR 0009: where a source is cited. Synthetic data only. */
describe.skipIf(!hasTestDatabase)(
  'EntitiesService source usage (citedBy)',
  () => {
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

    const name = (value: string) => [{ locale: 'de', field: 'name', value }];
    const title = (value: string) => [{ locale: 'de', field: 'title', value }];

    it('lists direct citations and recognitions of published entries, by label', async () => {
      const sourceId = await seedSource();
      const saintId = await seedSaint({ translations: name('B stub saint') });
      const miracleId = await seedMiracle({
        translations: title('A stub miracle'),
      });
      await seedCitation({
        sourceId,
        entityType: EntityType.saint,
        entityId: saintId,
        locus: 'p. 2',
      });
      await seedRecognition({
        miracleId,
        standing: RecognitionStanding.approved,
        sourceId,
        locus: 'p. 3',
      });

      const detail = await service.getDetail('source', sourceId, 'de');

      expect(detail.citedBy).toEqual([
        {
          entityType: 'miracle',
          id: miracleId,
          label: 'A stub miracle',
          locus: 'p. 3',
          excerpt: null,
          viaRecognition: true,
          excerptTranslation: null,
        },
        {
          entityType: 'saint',
          id: saintId,
          label: 'B stub saint',
          locus: 'p. 2',
          excerpt: null,
          viaRecognition: false,
          excerptTranslation: null,
        },
      ]);
    });

    it('follows the publish gate on every hop', async () => {
      const sourceId = await seedSource();
      const draftSaint = await seedSaint({ status: PublishStatus.draft });
      const deletedMiracle = await seedMiracle({ deleted: true });
      const liveMiracle = await seedMiracle();
      await seedCitation({
        sourceId,
        entityType: EntityType.saint,
        entityId: draftSaint,
      });
      await seedCitation({
        sourceId,
        entityType: EntityType.miracle,
        entityId: deletedMiracle,
      });
      await seedRecognition({
        miracleId: deletedMiracle,
        standing: RecognitionStanding.approved,
        sourceId,
      });
      await seedRecognition({
        miracleId: liveMiracle,
        standing: RecognitionStanding.approved,
        status: PublishStatus.draft,
        sourceId,
      });
      await seedRecognition({
        miracleId: liveMiracle,
        standing: RecognitionStanding.approved,
        citationDeleted: true,
        sourceId,
      });
      const deletedCitation = await seedCitation({
        sourceId,
        entityType: EntityType.miracle,
        entityId: liveMiracle,
      });
      await prisma().citation.update({
        where: { id: deletedCitation },
        data: { deletedAt: new Date() },
      });

      const detail = await service.getDetail('source', sourceId, 'de');

      expect(detail.citedBy).toEqual([]);
    });
  },
);
