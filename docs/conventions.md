# Conventions — KathApp

## Naming

- **Code identifiers:** English (`Saint`, `suggestionStatus`, `getMiracles`).
- **Docs:** German or English OK; prefer German for vision/product notes if the audience is the core team.
- **Files:** kebab-case for docs (`vision.md`); Nest/React follow framework norms (`*.module.ts`, `PascalCase` components).
- **DB (Prisma):** `PascalCase` models, `camelCase` fields, matching Contract names where practical.

## i18n Split

- **UI locale** lives in the URL (`/de/...`, `/en/...`) via TanStack Router.
- **Content locale** is a property of Translations / request params — **not** the same as UI locale.
- A user can browse the German UI while inspecting English (or Latin-source) content fields.
- Never conflate `i18n.language` with entity `locale` without an explicit mapping layer.

## API

- All public HTTP under `/v1/`.
- Soft-delete: filter `deletedAt IS NULL` by default on reads.
- **The publish gate follows every hop.** A public read must filter
  `status = published` not only on the requested entity but on everything it
  reaches through: citation sources, edge targets, and any entity added later.
  Filtering the root entity alone leaks unpublished metadata through the
  attached chips.
- Always maintain `updatedAt` (and `createdAt` where applicable).
- New fields are additive. Renaming or removing anything Contract-facing needs
  an ADR (`CLAUDE.md`).
- OpenAPI stays in sync with controllers: run `npm run openapi` in the same PR
  and commit `docs/openapi.json`; `npm run check:openapi` fails on drift.

## Inhalte (kuratierter Datensatz)

Die vollständigen Regeln stehen in
[`apps/api/curated/README.md`](../apps/api/curated/README.md); die, an denen
ein PR am häufigsten scheitert:

- Jede Aussage steht in einer zitierten Quelle. Wortlaute (`determination`,
  `excerpt`) sind wörtliche Zitate in der Sprache der Quelle.
- Der aktuelle Stand (letzte Anerkennung) zitiert eine Quelle des Heiligen
  Stuhls (`*.va`). Jede Anerkennung trägt `authorityLevel`.
- Schlüssel (`key`) werden nie umbenannt: daraus entstehen die Kennungen, und
  `images.json` zeigt auf dieselben Schlüssel.
- Fotos nur mit freier Lizenz (gemeinfrei, CC0, CC BY, CC BY-SA), Urheber und
  Quelle.

## Nichts von fremden Servern

Alles, was der Browser lädt, kommt vom eigenen Server: Schriften als Pakete
(`@fontsource-variable/*`), Kartengrundlage aus `world-atlas`, Fotos über
`/v1/images`. Eine Abhängigkeit, die etwas von einem CDN nachlädt, ist nicht
erlaubt; die Content-Security-Policy und der Smoke-Test schlagen dann fehl.
Ausnahme nur auf ausdrücklichen Wunsch des Maintainers, mit Eintrag in der
Datenschutzerklärung.

## Suggestions

Allowed statuses only: `submitted` | `in_review` | `accepted` | `rejected`.

Payload changes require `schemaVersion` bump + ADR if Contract-facing.

## Branches und Commits

- Branches von `main`, kurz und sprechend: `feat/…`, `fix/…`, `docs/…`.
  KI-Agenten arbeiten auf `claude/…`.
- Commit-Messages auf Englisch, im Imperativ, eine Zeile Zusammenfassung
  („Add the three canonization miracles of 16 October 2016“), bei Bedarf ein
  Absatz zum Warum.
- Ein Pull Request ist eine abgeschlossene Sache; die Beschreibung ist Deutsch
  und folgt der PR-Vorlage.

## PR Rules

1. CI green before merge: all six gates (`lint`, `check:docs`, `typecheck`,
   `test`, `build`, `check:openapi`) and the image job.
2. Contract or persistence changes → ADR + `packages/shared` update in the same PR series.
3. No invented saints/miracles/sources in fixtures that look like production knowledge.
4. Keep LICENSE (GPL-3.0); do not relicense casually.
5. Prefer focused commits; update `CHANGELOG.md` `[Unreleased]` for user-visible work.
6. Cross-app DTO drift is a bug — import from `@kathapp/shared`.

## Roles in Code

Use the shared `Role` union/enum; do not introduce parallel role strings (`guest`, `curator`, …) without ADR.

The privilege order lives in `packages/shared` as `roleAtLeast`. Both the API
guards and the web UI import it. Do not write a second rank table: the two would
drift, and the UI would then show actions the server rejects, or hide actions it
would allow.
