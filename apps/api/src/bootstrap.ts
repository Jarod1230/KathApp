import { INestApplication, ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { corsOrigins, extraImageSources, trustProxyHops, webDistDir } from './runtime-config';
import { serveWebApp } from './web-app';

type Env = Record<string, string | undefined>;

/**
 * Everything main.ts applies to the app beyond the module graph.
 *
 * It lives here so tests can boot an app configured exactly like production.
 * A search paging regression once slipped through because the HTTP test built
 * the module without the global pipes, and the defect was in a pipe.
 */
export function configureApp(app: INestApplication, env: Env = process.env): void {
  const express = app as NestExpressApplication;

  // Behind a reverse proxy (Caddy in deploy/), req.ip — and with it the rate
  // limit — must come from X-Forwarded-For. Off unless TRUST_PROXY says how
  // many proxies there are.
  const hops = trustProxyHops(env);
  if (hops > 0) express.set('trust proxy', hops);

  app.use(
    helmet({
      contentSecurityPolicy: {
        // Everything the site needs is served from its own origin: scripts,
        // styles, fonts, pictures, map data. The policy makes the browser
        // enforce that, so a stray CDN link fails visibly instead of quietly
        // sending visitors' IP addresses to a third party (Datenschutz).
        // Helmet's defaults allow any https: host for styles and fonts.
        directives: {
          'default-src': ["'self'"],
          'script-src': ["'self'"],
          'style-src': ["'self'", "'unsafe-inline'"],
          'font-src': ["'self'", 'data:'],
          'connect-src': ["'self'"],
          // Pictures served by this API and the inline SVG/data URLs Leaflet
          // uses. Map tiles from a provider need CSP_IMG_SRC.
          'img-src': ["'self'", 'data:', 'blob:', ...extraImageSources(env)],
        },
      },
    }),
  );

  // Takes effect for endpoints whose @Body is a class DTO. Endpoints that
  // still declare a plain TypeScript type validate by hand in their service.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const origins = corsOrigins(env);
  if (origins.length > 0) app.enableCors({ origin: origins });

  const dist = webDistDir(env);
  if (dist) serveWebApp(express, dist);
}
