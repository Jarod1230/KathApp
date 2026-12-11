import { afterEach, describe, expect, it, vi } from 'vitest';
import { contributionsEnabled } from '../src/lib/features';
import { getApiBaseUrl } from '../src/lib/api';

describe('contributionsEnabled', () => {
  it('is off unless the value is exactly "on"', () => {
    expect(contributionsEnabled({})).toBe(false);
    expect(contributionsEnabled({ VITE_CONTRIBUTIONS: '' })).toBe(false);
    expect(contributionsEnabled({ VITE_CONTRIBUTIONS: 'true' })).toBe(false);
    expect(contributionsEnabled({ VITE_CONTRIBUTIONS: 'off' })).toBe(false);
    expect(contributionsEnabled({ VITE_CONTRIBUTIONS: 'on' })).toBe(true);
  });
});

describe('getApiBaseUrl', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  // The production image serves web and API from one origin (ADR 0010) and is
  // built with VITE_API_URL=/. Requests must then go to "/v1/…", not "//v1/…",
  // which a browser reads as a host named "v1".
  it('turns "/" into same-origin requests', () => {
    vi.stubEnv('VITE_API_URL', '/');
    expect(`${getApiBaseUrl()}/v1/miracles`).toBe('/v1/miracles');
  });

  it('keeps an absolute API URL without its trailing slash', () => {
    vi.stubEnv('VITE_API_URL', 'https://api.example/');
    expect(getApiBaseUrl()).toBe('https://api.example');
  });
});
