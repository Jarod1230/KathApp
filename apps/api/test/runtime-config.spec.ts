import { describe, expect, it } from 'vitest';
import {
  corsOrigins,
  DEV_CORS_ORIGINS,
  extraImageSources,
  rateLimitPerMinute,
  trustProxyHops,
  webDistDir,
} from '../src/runtime-config';
import { isApiPath } from '../src/web-app';

describe('corsOrigins', () => {
  it('keeps the local dev origins when unset', () => {
    expect(corsOrigins({})).toEqual(DEV_CORS_ORIGINS);
  });

  it('switches CORS off with "none"', () => {
    expect(corsOrigins({ CORS_ORIGINS: 'none' })).toEqual([]);
  });

  it('takes a comma list, drops trailing slashes and anything that is not an origin', () => {
    expect(
      corsOrigins({ CORS_ORIGINS: 'https://a.example/, https://b.example:8443,*,https://c.example/path' }),
    ).toEqual(['https://a.example', 'https://b.example:8443']);
  });
});

describe('trustProxyHops', () => {
  it('trusts no proxy unless told how many there are', () => {
    expect(trustProxyHops({})).toBe(0);
    expect(trustProxyHops({ TRUST_PROXY: 'true' })).toBe(0);
    expect(trustProxyHops({ TRUST_PROXY: '0' })).toBe(0);
    expect(trustProxyHops({ TRUST_PROXY: '-1' })).toBe(0);
    expect(trustProxyHops({ TRUST_PROXY: '99' })).toBe(0);
  });

  it('takes a small hop count', () => {
    expect(trustProxyHops({ TRUST_PROXY: '1' })).toBe(1);
    expect(trustProxyHops({ TRUST_PROXY: ' 2 ' })).toBe(2);
  });
});

describe('rateLimitPerMinute', () => {
  it('defaults to 120 and ignores values outside 10..10000', () => {
    expect(rateLimitPerMinute({})).toBe(120);
    expect(rateLimitPerMinute({ RATE_LIMIT_PER_MINUTE: '0' })).toBe(120);
    expect(rateLimitPerMinute({ RATE_LIMIT_PER_MINUTE: '1e9' })).toBe(120);
    expect(rateLimitPerMinute({ RATE_LIMIT_PER_MINUTE: '300' })).toBe(300);
  });
});

describe('extraImageSources', () => {
  it('accepts plain https origins only', () => {
    expect(
      extraImageSources({ CSP_IMG_SRC: 'https://tiles.example https://x.example:8443 http://plain.example * https://a.example/p' }),
    ).toEqual(['https://tiles.example', 'https://x.example:8443']);
  });
});

describe('webDistDir', () => {
  it('serves no web app unless a directory is named', () => {
    expect(webDistDir({})).toBeNull();
    expect(webDistDir({ WEB_DIST_DIR: '  ' })).toBeNull();
    expect(webDistDir({ WEB_DIST_DIR: '/app/web' })).toBe('/app/web');
  });
});

describe('isApiPath', () => {
  it('claims the API routes and nothing that merely starts with the same letters', () => {
    for (const p of ['/v1', '/v1/miracles', '/health', '/health/ready', '/docs', '/docs/', '/docs-json']) {
      expect(isApiPath(p), p).toBe(true);
    }
    for (const p of ['/', '/de', '/de/miracles', '/v10', '/healthy', '/documents', '/assets/x.js']) {
      expect(isApiPath(p), p).toBe(false);
    }
  });
});
