import { resolve } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { PublishStatus } from '@prisma/client';
import { applyDataset, CuratedImportError } from '../../src/curated/apply';
import { loadDataset, type CuratedDataset } from '../../src/curated/dataset';
import { curatedId } from '../../src/curated/ids';
import {
  disconnect,
  hasTestDatabase,
  migrateTestSchema,
  prisma,
  resetDomainTables,
  testDatabaseUrl,
} from './db';
import { seedSaint } from './fixtures';

/** Synthetic on purpose (CLAUDE.md): nothing here names a real miracle. */
function stub(): CuratedDataset {
  return {
    sources: [
      {
        key: 'stub-source',
        language: 'en',
        url: 'https://www.vatican.va/stub-test-only',
        title: { de: 'Stub-Quelle (Test)', en: 'Stub source (test)' },
        notes: { de: 'Stub-Beschreibung (Test)', en: 'Stub description (test)' },
      },
    ],
    saints: [
      {
        key: 'stub-saint',
        name: { de: 'Stub-Heiliger (Test)', en: 'Stub saint (test)' },
        shortBio: { de: 'Nur Test.', en: 'Test only.' },
        citations: [{ source: 'stub-source', locus: 'p. 1' }],
      },
    ],
    miracles: [
      {
        key: 'stub-miracle',
        countryCode: 'XX',
        location: { latitude: 1, longitude: 2, precision: 'locality' },
        locationNote: 'test',
        title: { de: 'Stub-Wunder (Test)', en: 'Stub miracle (test)' },
        summary: { de: 'Nur Test.', en: 'Test only.' },
        placeName: { de: 'Stub-Ort', en: 'Stub place' },
        citations: [
          {
            source: 'stub-source',
            locus: 'p. 2',
            excerpt: 'stub miracle excerpt',
            excerptTranslation: { de: 'Stub-Wunderzitat übersetzt (Test)' },
          },
        ],
        recognitions: [
          {
            track: 'other',
            standing: 'under_examination',
            authority: { de: 'Test-Instanz', en: 'Test authority' },
            explanation: { de: 'Stub-Erklärung (Test)', en: 'Stub explanation (test)' },
            authorityLevel: 'diocesan',
            citation: { source: 'stub-source', locus: 'p. 3' },
          },
          {
            track: 'other',
            standing: 'approved',
            determination: 'stub determination',
            determinationTranslation: { de: 'Stub-Formel übersetzt (Test)' },
            authority: { de: 'Test-Instanz', en: 'Test authority' },
            explanation: { de: 'Stub-Erklärung (Test)', en: 'Stub explanation (test)' },
            authorityLevel: 'diocesan',
            citation: {
              source: 'stub-source',
              locus: 'p. 4',
              excerpt: 'stub excerpt',
              excerptTranslation: { de: 'Stub-Zitat übersetzt (Test)' },
            },
          },
        ],
        saints: [{ saint: 'stub-saint' }],
      },
    ],
  };
}

describe.skipIf(!hasTestDatabase)('curated import (ADR 0008)', () => {
  let app: INestApplication;
  let baseUrl: string;

  beforeAll(async () => {
    migrateTestSchema();
    process.env.DATABASE_URL = testDatabaseUrl;
    process.env.JWT_SECRET ??= 'test-secret-not-the-placeholder';

    const { NestFactory } = await import('@nestjs/core');
    const { AppModule } = await import('../../src/app.module');
    const { configureApp } = await import('../../src/bootstrap');
    app = await NestFactory.create(AppModule, { logger: false });
    configureApp(app);
    await app.listen(0);
    baseUrl = (await app.getUrl()).replace('[::1]', '127.0.0.1');
  }, 60_000);

  beforeEach(async () => {
    await resetDomainTables();
  });

  afterAll(async () => {
    await app?.close();
    await disconnect();
  });

  const getJson = async (path: string) => {
    const res = await fetch(`${baseUrl}${path}`);
    expect(res.status).toBe(200);
    return res.json();
  };

  it('makes the imported miracle public, with its newest recognition as standing', async () => {
    await applyDataset(prisma(), stub());

    const list = await getJson('/v1/miracles?locale=en');
    expect(list.total).toBe(1);
    expect(list.items[0]).toMatchObject({
      id: curatedId('miracle', 'stub-miracle'),
      label: 'Stub miracle (test)',
      placeName: 'Stub place',
      // The dataset lists recognitions oldest first; the last one is current.
      standing: 'approved',
      determination: 'stub determination',
    });

    // ADR 0012: the plain-language explanation reaches the detail page.
    const detail = await getJson(`/v1/miracles/${list.items[0].id}?locale=de`);
    expect(detail.recognitions.map((r: { explanation: string }) => r.explanation)).toEqual([
      'Stub-Erklärung (Test)',
      'Stub-Erklärung (Test)',
    ]);
    // ADR 0012 (Nachtrag): quote translations, in the exact locale only.
    expect(detail.recognitions[0].determinationTranslation).toBe('Stub-Formel übersetzt (Test)');
    expect(detail.recognitions[0].citation.excerptTranslation).toBe('Stub-Zitat übersetzt (Test)');
    const detailEn = await getJson(`/v1/miracles/${list.items[0].id}?locale=en`);
    expect(detailEn.recognitions[0].determinationTranslation).toBeNull();
    expect(detailEn.recognitions[0].citation.excerptTranslation).toBeNull();
    // The other quotes on the page and on the source page follow the same rule.
    expect(detail.citations[0].excerptTranslation).toBe('Stub-Wunderzitat übersetzt (Test)');
    expect(detailEn.citations[0].excerptTranslation).toBeNull();
    const source = await getJson(`/v1/sources/${curatedId('source', 'stub-source')}?locale=de`);
    expect(
      source.citedBy.map((u: { excerptTranslation: string | null }) => u.excerptTranslation),
    ).toContain('Stub-Wunderzitat übersetzt (Test)');

    const saints = await getJson('/v1/saints?locale=de');
    expect(saints.items[0]).toMatchObject({ label: 'Stub-Heiliger (Test)', miracleCount: 1 });
  });

  it('is idempotent: a second run changes no counts', async () => {
    await applyDataset(prisma(), stub());
    const count = async () => ({
      miracles: await prisma().miracle.count(),
      saints: await prisma().saint.count(),
      sources: await prisma().source.count(),
      citations: await prisma().citation.count(),
      recognitions: await prisma().recognition.count(),
      edges: await prisma().edge.count(),
      translations: await prisma().translation.count(),
    });
    const first = await count();

    const report = await applyDataset(prisma(), stub());

    expect(await count()).toEqual(first);
    expect(report.softDeleted).toBe(0);
  });

  it('soft-deletes curated rows that left the dataset, and hides them', async () => {
    await applyDataset(prisma(), stub());
    const smaller = stub();
    // A saint enters the dataset only with its miracle, so both leave together.
    smaller.miracles = [];
    smaller.saints = [];

    const report = await applyDataset(prisma(), smaller);

    expect(report.softDeleted).toBeGreaterThan(0);
    const row = await prisma().miracle.findUnique({
      where: { id: curatedId('miracle', 'stub-miracle') },
    });
    expect(row?.deletedAt).not.toBeNull();
    const saint = await prisma().saint.findUnique({
      where: { id: curatedId('saint', 'stub-saint') },
    });
    expect(saint?.deletedAt).not.toBeNull();
    expect((await getJson('/v1/miracles')).total).toBe(0);
    expect((await getJson('/v1/saints')).total).toBe(0);
  });

  it('leaves the image import\'s translations alone (ADR 0007)', async () => {
    // Images carry curated ids too, but their alt texts and captions come from
    // `import:images`, not from this dataset. Retiring them here would strip
    // every photo of its alt text until the image import runs again.
    await applyDataset(prisma(), stub());
    const alt = await prisma().translation.create({
      data: {
        entityType: 'image',
        entityId: 'cur_image_saint_stub-saint_0',
        locale: 'de',
        field: 'alt',
        value: 'Stub Alt (test)',
      },
    });

    const report = await applyDataset(prisma(), stub());

    expect(report.softDeleted).toBe(0);
    const row = await prisma().translation.findUnique({ where: { id: alt.id } });
    expect(row?.deletedAt).toBeNull();
  });

  it('never touches rows it did not create', async () => {
    const foreign = await seedSaint({
      translations: [{ locale: 'de', field: 'name', value: 'Fremd (Test)' }],
    });

    await applyDataset(prisma(), stub());

    const row = await prisma().saint.findUnique({ where: { id: foreign } });
    expect(row?.deletedAt).toBeNull();
    expect(row?.status).toBe(PublishStatus.published);
  });

  it('writes nothing when the dataset is invalid', async () => {
    // A published miracle citing an unpublished source: the database and the
    // publish gates would accept it, and the public page would then show the
    // miracle without its evidence. Only the dataset check catches it.
    const broken = stub();
    broken.sources[0].status = 'draft';

    await expect(applyDataset(prisma(), broken)).rejects.toBeInstanceOf(CuratedImportError);

    expect(await prisma().source.count()).toBe(0);
    expect(await prisma().miracle.count()).toBe(0);
  });

  it('refuses to take over a slug that belongs to a saint it does not own', async () => {
    await prisma().saint.create({ data: { slug: 'stub-saint' } });

    await expect(applyDataset(prisma(), stub())).rejects.toThrow(
      /slug is already used/,
    );
    expect(await prisma().miracle.count()).toBe(0);
  });

  it('imports the repository dataset and shows every located miracle on the map', async () => {
    const data = loadDataset(resolve(__dirname, '../../curated'));

    await applyDataset(prisma(), data);

    const located = data.miracles.filter((m) => m.location).length;
    const points = await getJson('/v1/miracles/points?locale=de');
    expect(points.total).toBe(located);
    expect(points.truncated).toBe(false);
    const list = await getJson(`/v1/miracles?limit=100`);
    expect(list.total).toBe(data.miracles.length);
    const saints = await getJson(`/v1/saints?limit=100`);
    expect(saints.total).toBe(data.saints.length);
  }, 60_000); // the full curated dataset grows with every import; 5 s default is too tight
});
