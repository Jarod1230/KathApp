import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { RecognitionStanding } from '@prisma/client';
import {
  disconnect,
  hasTestDatabase,
  migrateTestSchema,
  resetDomainTables,
  testDatabaseUrl,
} from './db';
import { seedMiracle, seedRecognition } from './fixtures';

/**
 * The browse lists over real HTTP, with the production configuration
 * (lessons learned, 2026-09-07: the service can be right while the
 * controller in front of it is wrong).
 */
describe.skipIf(!hasTestDatabase)('browse lists over HTTP (ADR 0006)', () => {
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

  const get = (path: string) => fetch(`${baseUrl}${path}`);

  it('lists miracles with no parameters at all', async () => {
    await seedMiracle();

    const res = await get('/v1/miracles');

    expect(res.status).toBe(200);
    expect((await res.json()).total).toBe(1);
  });

  it('routes /points to the map list, not to a detail lookup of id "points"', async () => {
    await seedMiracle({ latitude: 1, longitude: 2 });

    const res = await get('/v1/miracles/points');

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.items).toHaveLength(1);
    expect(body.truncated).toBe(false);
  });

  it('accepts a repeated standing parameter', async () => {
    const a = await seedMiracle();
    await seedRecognition({ miracleId: a, standing: RecognitionStanding.approved });
    const b = await seedMiracle();
    await seedRecognition({ miracleId: b, standing: RecognitionStanding.not_approved });
    await seedMiracle();

    const res = await get('/v1/miracles?standing=approved&standing=not_approved');

    expect(res.status).toBe(200);
    expect((await res.json()).total).toBe(2);
  });

  it('clamps or ignores malformed filters instead of answering 400', async () => {
    for (const query of [
      '?limit=abc',
      '?offset=-5',
      '?bbox=1,2,3',
      '?country=123',
      '?standing=',
      '?hasLocation=maybe',
    ]) {
      const res = await get(`/v1/miracles${query}`);
      expect(res.status, query).toBe(200);
    }
  });

  it('lists saints with no parameters', async () => {
    const res = await get('/v1/saints');

    expect(res.status).toBe(200);
    expect((await res.json()).items).toEqual([]);
  });

  it('still serves a miracle detail by id', async () => {
    const id = await seedMiracle();

    const res = await get(`/v1/miracles/${id}`);

    expect(res.status).toBe(200);
    expect((await res.json()).id).toBe(id);
  });
});
