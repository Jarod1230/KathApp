# Development — KathApp

## Prerequisites

- Node.js 20+ (LTS recommended)
- npm (workspaces in root `package.json`; pnpm also works)
- Docker + Docker Compose

## Environment

```bash
cp .env.example .env
```

Key vars:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Prisma → Postgres |
| `PORT` | API listen port (default `3000`) |
| `JWT_SECRET` | Bearer JWT signing secret |
| `JWT_EXPIRES_IN` | Access token TTL (default `7d`) |
| `NODE_ENV` | `development` locally. Only ever relaxes a check, never enables one |
| `AUTH_DEV_LOGIN` | `POST /v1/auth/dev-login` is enabled **only** when this is exactly `true`. Off by default |
| `VITE_API_URL` | Web → API base URL (default `http://localhost:3000`; `/` = same origin, as in the production image) |
| `VITE_CONTRIBUTIONS` | `on` shows suggest/login/review links. Anything else hides them (ADR 0010) |
| `VITE_MAP_TILE_URL` | Optional map tile URL template. Default: none — the map draws its own basemap from bundled Natural Earth data (public domain), so no visitor request goes to a third party. Set a provider you are allowed to use for street-level detail |
| `VITE_MAP_TILE_ATTRIBUTION` | Attribution HTML for that provider. Without it the URL itself is shown, so no notice is silently dropped |

Production settings and the container image: [`deployment.md`](deployment.md).

## Copy-paste run

```bash
# 1) Infra
cp .env.example .env
docker compose up -d

# 2) Install + shared build
npm install
npm run build -w @kathapp/shared

# 3) Prisma client + apply committed migration
npm run prisma:generate -w @kathapp/api
npm run prisma:migrate:deploy -w @kathapp/api
# (dev alternative creating new migrations: npm run prisma:migrate -w @kathapp/api)

# 3b) Real content, then photos (optional; without it every list is empty)
npm run import:curated -w @kathapp/api
npm run import:images -w @kathapp/api

# 4) API (terminal A)
npm run dev:api
# health:  http://localhost:3000/health
# search:  http://localhost:3000/v1/search?q=test&locale=de
# docs:    http://localhost:3000/docs

# 5) Web (terminal B)
npm run dev:web
# http://localhost:5173/de  (start page = the map)
```

Empty database: search returns `{ items: [] }`; detail routes return **404** for unknown/draft/soft-deleted ids. **No invented saints/miracles seed** — prefer empty; optional stub rows only if clearly labeled `Stub Entity (dev)` + `draft`.

To fill the database with the reviewed, source-backed starter content, run `npm run import:curated -w @kathapp/api` (idempotent; see [ADR 0008](decisions/0008-curated-import.md) and `apps/api/curated/README.md`). That dataset is the only seed; anything else stays a clearly labeled stub.

## Scripts

| Script | Intent |
| --- | --- |
| `npm run dev:api` | Nest API watch mode |
| `npm run dev:web` | Vite web app |
| `npm run build` | Build shared → api → web |
| `npm run typecheck` | Typecheck all workspaces (includes `test/`) |
| `npm run lint` | ESLint across the whole monorepo (root flat config) |
| `npm run lint:fix` | ESLint with `--fix` |
| `npm test` | Vitest unit tests (api + web) |
| `npm run test:watch -w @kathapp/api` | Vitest watch mode for one workspace |
| `npm run prisma:generate -w @kathapp/api` | Generate Prisma client |
| `npm run import:curated -w @kathapp/api` | Write the curated dataset (`apps/api/curated/`) into `DATABASE_URL` (ADR 0008) |
| `npm run check:curated -w @kathapp/api` | Validate the curated dataset without a database |
| `npm run images:fetch -w @kathapp/api` | Fetch creator, license and files for `curated/images.json` from Wikimedia Commons (needs `WIKIMEDIA_CONTACT`, network) |
| `npm run import:images -w @kathapp/api` | Write the curated photos into the database (after `import:curated`, no network) |
| `npm run check:docs` | Every relative link in the Markdown files points at something that exists |
| `npm run openapi` | Regenerate `docs/openapi.json` from the controllers |
| `npm run check:openapi` | Fail when `docs/openapi.json` differs from the code |
| `npm run prisma:migrate:deploy -w @kathapp/api` | Apply committed migrations |
| `npm run prisma:migrate -w @kathapp/api` | Dev migrate (may prompt) |
| `npm run prisma:studio -w @kathapp/api` | Prisma Studio |

## API (public read + auth/suggestions)

- `GET /health` — liveness only. Deliberately does **not** check Postgres: an outage should not make an orchestrator restart an API that would recover on its own
- `GET /health/ready` — readiness. Probes the database and answers 503 when it is unreachable. This is the one a load balancer should watch
- `GET /v1` — contract root
- `GET /v1/search?q=&locale=&type=&limit=&offset=` — published entities matching a translation in **any** content locale; empty `q` → empty list. `total` counts every match, `limit` (default 20, max 100) and `offset` are clamped and echoed back (ADR 0004)
- `GET /v1/saints/:id?locale=` — published saint + translations, citations, edge chips
- `GET /v1/miracles?q=&locale=&standing=&level=&country=&bbox=&hasLocation=&limit=&offset=` — published miracles, with location, current church standing and `approvalLevel`, sorted by title. `standing` is repeatable or comma-separated and accepts `unknown`; `level` narrows "approved" to `cause_of_saints`, `holy_see` or `diocesan` (ADR 0011); malformed filters are ignored, paging is clamped (ADR 0006)
- `GET /v1/miracles/points?q=&locale=&standing=&level=&country=&bbox=` — located miracles for the map, at most 1000, `truncated` when more exist
- `GET /v1/saints?q=&locale=&limit=&offset=` — published saints sorted by name, with their published miracle count
- `GET /v1/miracles/:id?locale=` — same for miracles, plus `location`, `placeName` and `recognitions` (newest first)
- `GET /v1/sources/:id?locale=` — same for sources, plus `citedBy`: every published entry the source backs (ADR 0009)
- `GET /v1/images?locale=` — every published photo with creator, license and source, for the credits page (ADR 0007)
- `GET /v1/images/:id/{thumb|large}` — the image bytes, served by the API itself
- `POST /v1/auth/dev-login` — upsert user + JWT (dev only; see Auth section)
- `GET /v1/auth/me` — Bearer → current user
- `POST /v1/suggestions` — Bearer contributor+ submit
- `GET /v1/suggestions` — Bearer reviewer+ list (`?status=`)
- `GET /v1/suggestions/:id` — Bearer owner or reviewer+
- `POST /v1/suggestions/:id/accept` — Bearer reviewer+ (publish-gates)
- `POST /v1/suggestions/:id/reject` — Bearer reviewer+
- OpenAPI: `/docs` zur Laufzeit, **und** als eingecheckte Datei unter
  [`openapi.json`](openapi.json). Nach jeder Änderung an einem Controller neu
  erzeugen und mitcommitten:

```bash
npm run openapi
```

Die CI prüft mit `npm run check:openapi`, dass die Datei dem Code entspricht.
Eine Spezifikation, die nur zur Laufzeit existiert, lässt sich weder lesen noch
im Pull Request prüfen.

Filters on public reads: `status=published`, `deletedAt IS NULL`. CORS allows `http://localhost:5173`.

### Bilder (ADR 0007)

Fotos kommen nur über den kuratierten Bild-Import herein:

```bash
# 1. Einträge in apps/api/curated/images.json eintragen (Ziel, Position,
#    Commons-Dateiname, Alt-Text/Bildunterschrift).
# 2. Urheber, Lizenz und Dateien von Wikimedia Commons holen. Die Robot Policy
#    von Wikimedia verlangt eine Kontaktangabe im User-Agent:
WIKIMEDIA_CONTACT=<url-oder-mail> npm run images:fetch -w @kathapp/api
# 3. Nach dem kuratierten Inhalte-Import in die Datenbank schreiben (ohne Netz):
npm run import:images -w @kathapp/api
```

Schritt 2 schreibt die Angaben in die JSON-Datei und die Bilder nach
`apps/api/curated/media/`; beides wird im PR geprüft und eingecheckt.
Die API liefert die Dateien unter `GET /v1/images/:id/{thumb|large}` selbst aus.


## Auth + Suggestions (dev)

Dev login is enabled **only** when `AUTH_DEV_LOGIN` is exactly `true`. Nothing
else switches it on, and `NODE_ENV` is not consulted. When disabled the endpoint
returns 404.

The endpoint mints a token for any email address, including `role: "admin"`.
Never enable it on anything other people can reach.

`JWT_SECRET` must be set or the API refuses to start. There is no built-in
fallback. The placeholder in `.env.example` is rejected unless
`NODE_ENV=development`.

```bash
# Dev login → JWT
curl -s -X POST http://localhost:3000/v1/auth/dev-login \
  -H 'content-type: application/json' \
  -d '{"email":"reviewer@example.com","role":"reviewer"}'
# → { "accessToken":"...", "user":{ "id","email","role" } }

TOKEN='<accessToken from above>'

# Current user
curl -s http://localhost:3000/v1/auth/me -H "authorization: Bearer $TOKEN"

# Submit suggestion (contributor+)
curl -s -X POST http://localhost:3000/v1/suggestions \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{
    "schemaVersion": 1,
    "payload": {
      "kind": "entity",
      "op": "create",
      "entityType": "source",
      "fields": { "language": "la", "status": "draft" },
      "translations": [{ "locale": "de", "field": "title", "value": "Stub Entity (dev)" }]
    }
  }'

# List (reviewer+)
curl -s "http://localhost:3000/v1/suggestions?status=submitted" \
  -H "authorization: Bearer $TOKEN"

# Accept / reject (reviewer+) — accept runs publish-gates when resulting status is published
# curl -s -X POST http://localhost:3000/v1/suggestions/<id>/accept -H "authorization: Bearer $TOKEN"
# curl -s -X POST http://localhost:3000/v1/suggestions/<id>/reject \
#   -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' \
#   -d '{"reviewNote":"needs citation"}'
```

Publish-gate failures on accept return **400** with `{ "gates": ["translation_required"|"citation_required"], "message": "Publish gates failed" }`. A miracle no longer needs a linked saint to be published (ADR 0006).

Public `GET` search/detail stay open (no Bearer required).

## Web

- Dev: `http://localhost:5173` — locale entry `/de`, `/en`; the start page is the full-screen map
- All pages call the API via TanStack Query (`VITE_API_URL`); routes in `apps/web/src/router.tsx`, overview in [`architecture.md`](architecture.md)
- Every user-facing text lives in `apps/web/src/i18n.ts`, in German **and** English; a test fails when one side is missing
- Suggest and the review queue work; admin list and edit pages are still placeholders. With `VITE_CONTRIBUTIONS` not `on` all of it is hidden

## Database

Prisma schema: `apps/api/prisma/schema.prisma`  
Committed migrations: `apps/api/prisma/migrations/` (init, miracle location and
recognition, images, recognition authority). A schema change always comes with a
new migration in the same PR.

## Quality Gates

CI runs six gates — lint, doc links, typecheck, test, build, OpenAPI drift — and
**every one of them blocks the merge**. A second job builds the production image
and runs `scripts/smoke-test.sh` against it. Run the same sequence locally
before pushing, and read the exit code, not the output:

```bash
npm run lint && npm run check:docs && npm run typecheck && npm test && npm run build && npm run check:openapi
```

### Integration tests

Tests that touch the database need a running Postgres and `TEST_DATABASE_URL`
in the root `.env`. They use a **separate schema** (`?schema=test`), so they
truncate their own tables and never touch your working data.

```bash
docker compose up -d
npm test
```

Without `TEST_DATABASE_URL` the integration suite is skipped locally. Under CI
it is a hard error, so the suite cannot quietly disappear into a false green.

Linting is owned by the root `eslint.config.mjs`; workspaces do not carry their own
lint scripts. `@typescript-eslint/consistent-type-imports` is disabled for
`apps/api` on purpose: NestJS resolves constructor dependencies from the
`design:paramtypes` metadata TypeScript emits, and an `import type` is erased
before that metadata is written, which breaks DI at runtime.

## Where `.env` is read

There is exactly **one** `.env`, at the repository root. npm runs workspace
scripts with the working directory set to the workspace, so neither Prisma nor
Nest would find it on their own. The `dev` and `prisma:*` scripts in
`apps/api` therefore load it explicitly via `dotenv-cli`. A missing file is
tolerated, and variables already present in the environment win, so CI and
production keep using real environment variables.

`start` / `start:prod` deliberately do **not** read `.env` — deployments supply
their own environment.

## Notes

- Do not commit secrets; keep `.env` local.
- Build `@kathapp/shared` before api/web so workspace imports resolve to `dist/`.
- GPL-3.0 — do not break LICENSE.
