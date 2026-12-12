import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { hasTestDatabase, migrateTestSchema, testDatabaseUrl } from './db';

/**
 * The production image serves the built web app from the API process
 * (ADR 0010). The failure that matters is silent: an API path answered with
 * index.html and a 200, which a client then tries to parse as JSON.
 */
describe.skipIf(!hasTestDatabase)('web app served by the API', () => {
  let app: INestApplication;
  let baseUrl: string;
  let dist: string;

  beforeAll(async () => {
    migrateTestSchema();
    process.env.DATABASE_URL = testDatabaseUrl;
    process.env.JWT_SECRET ??= 'test-secret-not-the-placeholder';

    dist = mkdtempSync(join(tmpdir(), 'kathapp-web-'));
    writeFileSync(join(dist, 'index.html'), '<!doctype html><title>probe-index</title>');
    mkdirSync(join(dist, 'assets'));
    writeFileSync(join(dist, 'assets', 'app-abc123.js'), 'console.log(1)');
    writeFileSync(join(dist, 'favicon.svg'), '<svg/>');

    const { NestFactory } = await import('@nestjs/core');
    const { AppModule } = await import('../../src/app.module');
    const { configureApp } = await import('../../src/bootstrap');
    app = await NestFactory.create(AppModule, { logger: false });
    configureApp(app, { ...process.env, WEB_DIST_DIR: dist, CORS_ORIGINS: 'none' });
    await app.listen(0);
    baseUrl = (await app.getUrl()).replace('[::1]', '127.0.0.1');
  }, 60_000);

  afterAll(async () => {
    await app?.close();
    if (dist) rmSync(dist, { recursive: true, force: true });
  });

  it('answers the start page and deep links with index.html, uncached', async () => {
    for (const path of ['/', '/de', '/de/miracles/cur_miracle_x', '/en/saints?q=a']) {
      const res = await fetch(`${baseUrl}${path}`);
      expect(res.status, path).toBe(200);
      expect(await res.text(), path).toContain('probe-index');
      expect(res.headers.get('cache-control'), path).toBe('no-cache');
    }
  });

  it('serves hashed assets as immutable', async () => {
    const res = await fetch(`${baseUrl}/assets/app-abc123.js`);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('console.log(1)');
    expect(res.headers.get('cache-control')).toContain('immutable');
  });

  it('leaves API paths to the API, including their 404s', async () => {
    const health = await fetch(`${baseUrl}/health`);
    expect(health.status).toBe(200);
    expect((await health.json()).status).toBe('ok');

    const missing = await fetch(`${baseUrl}/v1/does-not-exist`);
    expect(missing.status).toBe(404);
    expect(missing.headers.get('content-type')).toContain('application/json');
  });

  it('sends security headers and no CORS header when CORS is off', async () => {
    const res = await fetch(`${baseUrl}/de`, { headers: { Origin: 'https://evil.example' } });
    const csp = res.headers.get('content-security-policy') ?? '';
    expect(csp).toContain("img-src 'self' data: blob:");
    // Nothing may load from another host: no https: wildcard anywhere.
    for (const directive of ['default-src', 'script-src', 'style-src', 'font-src', 'connect-src']) {
      const value = csp.split(';').map((d) => d.trim()).find((d) => d.startsWith(`${directive} `));
      expect(value, directive).toBeDefined();
      expect(value, directive).not.toMatch(/https:|\*/);
    }
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
  });
});
