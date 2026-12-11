/**
 * Settings a deployment passes in through the environment, parsed in one
 * place so each rule can be tested on its own.
 *
 * Every parser here falls to the safe side when a value is missing or
 * malformed: no extra CORS origin, no trusted proxy, no extra image host.
 * NODE_ENV is never consulted (CLAUDE.md, "Roles & Security Baseline").
 */

type Env = Record<string, string | undefined>;

/** Origins a local Vite dev server runs on. Used when CORS_ORIGINS is unset. */
export const DEV_CORS_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173'];

/**
 * Browser origins allowed to call the API from another origin.
 *
 * In the production image the web app is served by the API itself (same
 * origin), so no CORS is needed and `CORS_ORIGINS=none` switches it off.
 * Unset keeps the local dev origins, as before.
 */
export function corsOrigins(env: Env): string[] {
  const raw = env.CORS_ORIGINS?.trim();
  if (!raw) return DEV_CORS_ORIGINS;
  if (raw === 'none') return [];
  return raw
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter((o) => /^https?:\/\/[^/\s]+$/.test(o));
}

/**
 * How many reverse proxies stand in front of the API.
 *
 * Behind a proxy every request comes from the proxy's address, so the
 * per-IP rate limit would put all visitors into one bucket. Trusting
 * X-Forwarded-For without a proxy is worse: any client could pick its own
 * address and walk around the limit. Hence a hop count, and 0 unless set to a
 * small positive integer.
 */
export function trustProxyHops(env: Env): number {
  const raw = env.TRUST_PROXY?.trim();
  if (!raw || !/^\d+$/.test(raw)) return 0;
  const n = Number(raw);
  return n >= 1 && n <= 5 ? n : 0;
}

/** Requests per minute and IP. Default 120; only whole numbers 10..10000. */
export function rateLimitPerMinute(env: Env): number {
  const raw = env.RATE_LIMIT_PER_MINUTE?.trim();
  if (raw && /^\d+$/.test(raw)) {
    const n = Number(raw);
    if (n >= 10 && n <= 10_000) return n;
  }
  return 120;
}

/**
 * Extra hosts the Content-Security-Policy allows images from — map tiles,
 * when VITE_MAP_TILE_URL points at a tile server. Only plain https origins.
 */
export function extraImageSources(env: Env): string[] {
  const raw = env.CSP_IMG_SRC?.trim();
  if (!raw) return [];
  return raw.split(/[\s,]+/).filter((o) => /^https:\/\/[A-Za-z0-9.-]+(:\d+)?$/.test(o));
}

/** Directory with the built web app (apps/web/dist), or null to serve none. */
export function webDistDir(env: Env): string | null {
  const raw = env.WEB_DIST_DIR?.trim();
  return raw ? raw : null;
}
