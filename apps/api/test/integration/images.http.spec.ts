import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { PublishStatus } from '@prisma/client';
import {
  hasTestDatabase,
  migrateTestSchema,
  resetDomainTables,
  testDatabaseUrl,
} from './db';
import { seedImage, seedMiracle, seedSaint } from './fixtures';

/**
 * ADR 0007 over real HTTP, configured like production (helmet included,
 * which is what sets the cross-origin header this endpoint must override).
 *
 * Most tests here check that something does NOT appear: an image is public
 * only when it, its subject and both stored sizes are. A missed condition
 * raises no error; it serves a picture of an unpublished entry.
 */
describe.skipIf(!hasTestDatabase)('images (ADR 0007)', () => {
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
  });

  const get = (path: string) => fetch(`${baseUrl}${path}`);
  const json = async (path: string) => {
    const res = await get(path);
    expect(res.status).toBe(200);
    return res.json();
  };
  const title = (value: string) => [{ locale: 'de', field: 'title', value }];
  const name = (value: string) => [{ locale: 'de', field: 'name', value }];

  describe('file download', () => {
    it('serves the bytes with type, cache and cross-origin headers', async () => {
      const miracleId = await seedMiracle({ translations: title('Stub') });
      const imageId = await seedImage({ subjectType: 'miracle', subjectId: miracleId });

      const res = await get(`/v1/images/${imageId}/large`);

      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toBe('image/jpeg');
      expect(res.headers.get('cross-origin-resource-policy')).toBe('cross-origin');
      expect(res.headers.get('cache-control')).toBe('public, max-age=86400');
      expect(res.headers.get('etag')).toBe(`"sha-large-${imageId}"`);
      expect(Buffer.from(await res.arrayBuffer()).toString()).toBe(`stub-large-${imageId}`);
    });

    it('answers 304 when the ETag still matches', async () => {
      const miracleId = await seedMiracle({ translations: title('Stub') });
      const imageId = await seedImage({ subjectType: 'miracle', subjectId: miracleId });

      const res = await fetch(`${baseUrl}/v1/images/${imageId}/thumb`, {
        headers: { 'If-None-Match': `"sha-thumb-${imageId}"` },
      });

      expect(res.status).toBe(304);
    });

    it.each([
      ['a draft image', { status: PublishStatus.draft }, {}],
      ['a deleted image', { deleted: true }, {}],
      ['an image of a draft subject', {}, { status: PublishStatus.draft }],
      ['an image of a deleted subject', {}, { deleted: true }],
      ['an image missing its other size', { variants: ['large' as const] }, {}],
    ])('does not serve %s', async (_label, imageOpts, subjectOpts) => {
      const saintId = await seedSaint({ ...subjectOpts, translations: name('Stub') });
      const imageId = await seedImage({
        subjectType: 'saint',
        subjectId: saintId,
        ...imageOpts,
      });

      expect((await get(`/v1/images/${imageId}/large`)).status).toBe(404);
      const credits = await json('/v1/images');
      expect(credits.items).toEqual([]);
      expect(credits.total).toBe(0);
    });

    it('does not serve an unknown size', async () => {
      const miracleId = await seedMiracle({ translations: title('Stub') });
      const imageId = await seedImage({ subjectType: 'miracle', subjectId: miracleId });

      expect((await get(`/v1/images/${imageId}/original`)).status).toBe(404);
    });
  });

  describe('detail pages', () => {
    it('lists public images by position with alt, caption and license', async () => {
      const miracleId = await seedMiracle({ translations: title('Stub') });
      // Seeded out of order, so a missing ORDER BY returns the wrong order.
      const second = await seedImage({
        subjectType: 'miracle',
        subjectId: miracleId,
        position: 1,
      });
      const first = await seedImage({
        subjectType: 'miracle',
        subjectId: miracleId,
        position: 0,
        translations: [
          { locale: 'en', field: 'alt', value: 'Stub alt en' },
          { locale: 'de', field: 'alt', value: 'Stub alt de' },
          { locale: 'de', field: 'caption', value: 'Stub caption de' },
        ],
      });
      await seedImage({
        subjectType: 'miracle',
        subjectId: miracleId,
        position: 2,
        status: PublishStatus.draft,
      });

      const detail = await json(`/v1/miracles/${miracleId}?locale=en`);

      expect(detail.images.map((i: { id: string }) => i.id)).toEqual([first, second]);
      expect(detail.images[0]).toMatchObject({
        alt: 'Stub alt en',
        caption: 'Stub caption de',
        creator: 'Stub Creator (dev)',
        license: 'CC-BY-SA-4.0',
        src: `/v1/images/${first}/large`,
        thumbSrc: `/v1/images/${first}/thumb`,
        width: 1280,
        thumbWidth: 480,
      });
    });

    it('does not show an image of another subject with the same id', async () => {
      // subjectType is part of the key: a saint and a miracle can never share
      // pictures even if ids collided.
      const saintId = await seedSaint({ translations: name('Stub') });
      const miracleId = await seedMiracle({ translations: title('Stub') });
      await seedImage({ subjectType: 'miracle', subjectId: saintId });
      await seedImage({ subjectType: 'saint', subjectId: miracleId });

      expect((await json(`/v1/saints/${saintId}`)).images).toEqual([]);
      expect((await json(`/v1/miracles/${miracleId}`)).images).toEqual([]);
    });
  });

  describe('lists', () => {
    it('carries the lowest public position as title image', async () => {
      const miracleId = await seedMiracle({
        latitude: 1,
        longitude: 2,
        translations: title('Stub'),
      });
      await seedImage({
        subjectType: 'miracle',
        subjectId: miracleId,
        position: 0,
        status: PublishStatus.draft,
      });
      const shown = await seedImage({
        subjectType: 'miracle',
        subjectId: miracleId,
        position: 3,
      });
      await seedImage({ subjectType: 'miracle', subjectId: miracleId, position: 5 });

      const list = await json('/v1/miracles');
      const points = await json('/v1/miracles/points');

      expect(list.items[0].image.id).toBe(shown);
      expect(points.items[0].image.id).toBe(shown);
    });

    it('gives saints their title image and null without one', async () => {
      const withImage = await seedSaint({ translations: name('A Stub') });
      await seedSaint({ translations: name('B Stub') });
      const imageId = await seedImage({ subjectType: 'saint', subjectId: withImage });

      const list = await json('/v1/saints');

      expect(list.items.map((i: { image: { id: string } | null }) => i.image?.id ?? null)).toEqual([
        imageId,
        null,
      ]);
    });

    it('names the subject on the credits page', async () => {
      const saintId = await seedSaint({ translations: name('Stub Saint') });
      await seedImage({ subjectType: 'saint', subjectId: saintId, license: 'PD', creator: null });

      const credits = await json('/v1/images');

      expect(credits.total).toBe(1);
      expect(credits.items[0]).toMatchObject({
        subjectType: 'saint',
        subjectId: saintId,
        subjectLabel: 'Stub Saint',
        license: 'PD',
        creator: null,
      });
    });
  });
});
