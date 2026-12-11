import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { hasTestDatabase, migrateTestSchema, testDatabaseUrl } from './db';

/**
 * The per-IP limit only means something if "IP" is the visitor's address.
 * Behind a proxy (TRUST_PROXY=1) it comes from X-Forwarded-For; without one,
 * that header must be ignored, or a client could rotate it past the limit.
 */
describe.skipIf(!hasTestDatabase)('rate limit and TRUST_PROXY', () => {
  const apps: INestApplication[] = [];

  async function boot(env: Record<string, string>): Promise<string> {
    const { NestFactory } = await import('@nestjs/core');
    const { AppModule } = await import('../../src/app.module');
    const { configureApp } = await import('../../src/bootstrap');
    const app = await NestFactory.create(AppModule, { logger: false });
    configureApp(app, { ...process.env, ...env });
    await app.listen(0);
    apps.push(app);
    return (await app.getUrl()).replace('[::1]', '127.0.0.1');
  }

  beforeAll(() => {
    migrateTestSchema();
    process.env.DATABASE_URL = testDatabaseUrl;
    process.env.JWT_SECRET ??= 'test-secret-not-the-placeholder';
    // Read when AppModule is first imported, which happens in boot().
    process.env.RATE_LIMIT_PER_MINUTE = '10';
  });

  afterAll(async () => {
    for (const app of apps) await app.close();
  });

  const hit = (base: string, ip: string) =>
    fetch(`${base}/v1`, { headers: { 'X-Forwarded-For': ip } }).then((r) => r.status);

  it('behind one proxy, counts each forwarded address on its own', async () => {
    const base = await boot({ TRUST_PROXY: '1' });
    for (let i = 0; i < 10; i++) expect(await hit(base, '203.0.113.1')).toBe(200);
    expect(await hit(base, '203.0.113.1')).toBe(429);
    expect(await hit(base, '203.0.113.2')).toBe(200);
  });

  it('without TRUST_PROXY, a forged X-Forwarded-For does not reset the limit', async () => {
    const base = await boot({});
    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) statuses.push(await hit(base, `198.51.100.${i}`));
    expect(statuses.slice(0, 10).every((s) => s === 200)).toBe(true);
    expect(statuses.slice(10)).toEqual([429, 429]);
  });
});
