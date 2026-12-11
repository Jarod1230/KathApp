import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';

/**
 * Paths that belong to the API. Everything else is the single-page web app.
 * A request for /v1/unknown must answer the API's 404, not the web app's
 * index.html with a 200 — a client would otherwise parse HTML as JSON.
 */
const API_PREFIXES = ['/v1', '/health', '/docs'];

export function isApiPath(path: string): boolean {
  return API_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`) || path.startsWith(`${p}-`));
}

/**
 * Serves the built web app from the API process (ADR 0010): one container,
 * one origin, no CORS and no second web server to configure.
 *
 * - Hashed files under /assets are immutable and cached for a year.
 * - index.html is never cached, so a deploy takes effect on the next visit.
 * - Any other GET that is not an API path and not a file gets index.html,
 *   because the router lives in the browser (/de/miracles/…).
 */
export function serveWebApp(app: NestExpressApplication, dir: string): void {
  const root = resolve(dir);
  const index = join(root, 'index.html');
  if (!existsSync(index)) {
    throw new Error(
      `WEB_DIST_DIR is set to ${root}, but there is no index.html in it. ` +
        'Build the web app (npm run build -w @kathapp/web) or unset WEB_DIST_DIR.',
    );
  }

  app.useStaticAssets(root, {
    index: false,
    redirect: false,
    setHeaders: (res, filePath) => {
      if (filePath.startsWith(join(root, 'assets'))) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      } else {
        res.setHeader('Cache-Control', 'public, max-age=3600');
      }
    },
  });

  app.use((req: Request, res: Response, next: NextFunction) => {
    if ((req.method !== 'GET' && req.method !== 'HEAD') || isApiPath(req.path)) {
      next();
      return;
    }
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(index);
  });
}
