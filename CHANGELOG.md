# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Security

- **Nichts wird von fremden Servern geladen.** Die Content-Security-Policy erlaubt Skripte, Styles, Schriften und Verbindungen nur noch von der eigenen Adresse (Helmet erlaubte zuvor jeden `https:`-Host für Styles und Schriften). Der Smoke-Test prüft `index.html` und CSS des Images auf fremde Hosts.
- **The dev login was reachable in a normal deployment.** It was enabled whenever `NODE_ENV !== 'production'`, and nothing in the repository sets `NODE_ENV` — including `start:prod`, which is plain `node dist/main.js`. `POST /v1/auth/dev-login` mints a token for any email address at any role, so a deployment that simply never set the variable handed out admin access. It is now off unless `AUTH_DEV_LOGIN` is exactly `true`, and `NODE_ENV` no longer enables anything.
- **The JWT signing key had a built-in fallback.** `JWT_SECRET` fell back to the literal `dev-change-me`, the value committed to `.env.example`, so a deployment that forgot the variable signed tokens with a key anyone could read in the repository. The API now refuses to start without a real secret, and rejects the placeholder unless `NODE_ENV=development`.
- Added `helmet`, a global `ValidationPipe`, and per-IP rate limiting (120/min by default, 5/min on `dev-login`)

### Added

- Bilder: 62 weitere Porträts, Gemälde und Statuen von Heiligen und Seligen aus Wikimedia Commons (gemeinfrei oder CC), mit Bildbeschreibungen.
- Kuratierte Inhalte: Wunder-Dekrete 2026 (Isacchi, Hoyek, Staltari); Quellentitel ab Juni 2022 nennen das Dikasterium.
- Kuratierte Inhalte: Wunder-Dekrete 2025 (Poloni ×2, De Palma, Valera Parra, Shaw).
- Kuratierte Inhalte: Wunder-Dekrete 2024 (Paradis, Douayhy, Torres Padilla, Costa de Beauregard, Elena Guerra, Allamano mit beiden Wundern, Merlini, Troncatti) – jetzt 152 Wunder, 120 Heilige, 249 Quellen.
- Kuratierte Inhalte: Wunder-Dekrete 2022 und 2023 (Panas, Zatti, Barrecheguren, Jacinto Vera, Elisa Martinez, Mama Antula, Pironio, Moisés Lira) – jetzt 143 Wunder, 112 Heilige, 238 Quellen.
- Kuratierte Inhalte: Wunder-Dekrete 2021 (Barelli, Jeningen, Johannes Paul I., Duque Hencker, Titus Brandsma, Marie Rivier, Cecchin) – jetzt 134 Wunder, 104 Heilige, 221 Quellen.
- Kuratierte Inhalte: Wunder-Dekrete 2020 (Devasahayam, Rubatto, Carlo Acutis Seligsprechung, de Bus, Mantovani, McGivney, Jaricot, Esquiú, Pater Jordan, Samà, Russolillo, Requenses in Longo, Czacka, Tolomeo, Ciceri) – jetzt 127 Wunder, 97 Heilige, 209 Quellen.
- Kuratierte Inhalte: Wunder-Dekrete 2019 (Riquelme, Donizetti, Lucia Ripamonti, Wyszyński, Mottola, Sabattini, Palazzolo, Marella, Ambrosoli, Velotti) – jetzt 110 Wunder, 83 Heilige, 187 Quellen.
- **Wunder-Dekrete 2018 (Paket 7).** Zehn Wunder mit neun neuen Heiligen und Seligen, darunter Maria Katharina Kasper aus Dernbach (mit ihrem Seligsprechungswunder von 1945), Nunzio Sulprizio, Guadalupe Ortiz de Landázuri und Benedetta Bianchi Porro. Jetzt 100 Wunder, 73 Heilige, 172 Quellen.
- **Wunder-Dekrete 2017 (Paket 6).** Sechs Wunder mit fünf neuen Heiligen und Seligen (Angelo da Acri, Solanus Casey, Hanna Chrzanowska, John Sullivan, Carmen Rendiles samt ihrem Heiligsprechungswunder von 2025). Übersprungen, weil das Wunder nicht beschrieben ist: Arsenio da Trigolo, Clara Fey, Catalina de María Rodríguez, Adèle de Trenquelléon, Tiburcio Arnáiz, Leopoldina Naudet; Giovanni Battista Fouque nicht auffindbar. Jetzt 90 Wunder, 64 Heilige, 160 Quellen.
- **Wunder-Dekrete 2016 (Paket 5).** Elf Wunder mit sieben neuen Heiligen und Seligen (Stanisław Papczyński, Manuel González García, Ludovico Pavoni, Alfonso Maria Fusco, Salomon Leclercq, Louis-Antoine-Rose Ormières, Faustino Míguez), bei Heiligsprechungen auch das frühere Seligsprechungswunder, soweit beschrieben. Jetzt 84 Wunder, 59 Heilige, 150 Quellen.
- **Wunder-Dekrete 2015 (Paket 4).** Neun Wunder mit sieben neuen Seligen und Heiligen (Vincenzo Grossi, Maria Salvat Romero, Giacomo Abbondo, Francisco de Paula Victor, Maria Celeste Crostarosa, Maria di Gesù Santocanale, Maria Elisabeth Hesselblad); bei Santocanale auch das Heiligsprechungswunder von 2021. Übersprungen, weil das Wunder nirgends beschrieben ist: Maria Teresa Casini, Klara Szczęsna, Władysław Bukowiński, Itala Mela. Jetzt 73 Wunder, 52 Heilige, 137 Quellen.
- **Wunder-Dekrete September und Dezember 2014 (Paket 3).** Neun Wunder mit sechs neuen Seligen und Heiligen (Maria Cristina Brando, Pio Alberto Del Corona, Marie-Élisabeth Turgeon, Jeanne-Émilie de Villeneuve, Marie-Alphonsine Danil Ghattas, Mariam Baouardy), bei den drei Heiligsprechungen auch das frühere Seligsprechungswunder, soweit beschrieben. Älteren Einträgen aus Paket 1 und 2 fehlte das ungefähre Datum; es ist nachgetragen. Jetzt 64 Wunder, 45 Heilige, 127 Quellen.
- **Wunder-Dekrete 2014 (bis Juni) und Nachträge 2013 (Paket 2).** Zehn Wunder mit neun neuen Seligen und Heiligen (u. a. Maria Cristina von Savoyen, Ludovico da Casoria, Irene Stefani) und dem Seligsprechungswunder Pauls VI.; Hergang aus den Seiten des Dikasteriums für die Selig- und Heiligsprechungsprozesse (causesanti.va). Jetzt 55 Wunder, 39 Heilige, 119 Quellen.
- **Wunder-Dekrete 2013 (Paket 1 der chronologischen Durchsicht).** Neu: Heilung von Luke Burgie in Colorado Springs (Maria Theresia Bonzel), José Ignacio Ureta Wilson in Santiago de Chile (Álvaro del Portillo), Francesco Maria (Madre Speranza) und ein Neugeborenes in Como (Giovannina Franchi), mit den vier Seligen (jetzt 45 Wunder, 30 Heilige, 104 Quellen).
- **Clemens August von Galen und sein Wunder.** Neu: der selige Clemens August von Galen (aus Dinklage, Bischof von Münster) und die Heilung des 13-jährigen Henrikus Nahak 1995 in Atambua (Timor, Indonesien), Dekret vom 20.12.2004, auf der Karte. Heilige kommen nur noch zusammen mit einem Wunder in den Datensatz; die Prüfung lehnt einen Heiligen ohne veröffentlichtes Wunder ab (jetzt 41 Wunder, 26 Heilige, 98 Quellen).
- **Alle Belegzitate übersetzt.** Auch die Belegstellen von Wundern und Heiligen und die Liste „Belegt in diesen Einträgen“ auf Quellenseiten zeigen unter fremdsprachigen Zitaten eine „Übersetzung (sinngemäß)“ (79 weitere Zitate). Im kuratierten Import ist die Übersetzung jetzt für jedes Zitat Pflicht.
- **Zitate im kirchlichen Stand übersetzt (ADR 0012, Nachtrag).** Unter jedem fremdsprachigen Zitat steht eine Übersetzung, gekennzeichnet als „Übersetzung (sinngemäß)“; das Original bleibt maßgeblich. Die Wunderliste zeigt neben dem Stand kein Originalzitat mehr. API: `citation.excerptTranslation`, `determinationTranslation`, nur in der angefragten Sprache.
- **Kirchlicher Stand in einfacher Sprache (ADR 0012).** Jeder Schritt im Verlauf sagt jetzt in ein, zwei Sätzen, wer wann was entschieden hat; das Zitat bleibt als Beleg darunter und ist mit seiner Sprache beschriftet. Der Verlauf läuft von alt nach neu, Daten sind ausgeschrieben („18. Januar 1862“), Fachbegriffe ersetzt („Entschieden von“, „Ortsbischof“, „Prüfung einer Erscheinung …“). Neues API-Feld `explanation` an jeder Anerkennung, im kuratierten Datensatz Pflicht; alle 47 Anerkennungen haben eine Erklärung.
- **Stufen von „Anerkannt“ neu gestaltet.** Der Filterchip öffnet sich zu einer Kapsel mit den drei Stufen und eigenen Zeichen (Strahlenstern, gekreuzte Schlüssel, Mitra); die Karte zeigt Heiligsprechungswunder mit Goldrand und nur bischöflich anerkannte als hohlen Ring, mit Legende. „Anerkannt“ steht jetzt als erster Stand.
- **Filter „Anerkannt“ nach Stufe (ADR 0011).** Unter „Anerkannt“ lässt sich jetzt wählen, wer anerkannt hat: Selig-/Heiligsprechung (Dekret, vom Papst bestätigt), Papst / Vatikan oder nur der Bischof. Listen, Karte und Detailseiten schreiben die Stufe an den Stand („Anerkannt · Papst / Vatikan“). Neues Feld `authorityLevel` an jeder Anerkennung, im kuratierten Datensatz Pflicht; alle 40 Wunder sind eingeordnet. API: Filter `level`, Feld `approvalLevel`.
- **Heiligsprechungen vom 13.10.2019:** Irmã Dulce (der blinde Dirigent José Maurício Moreira sieht wieder, Salvador) und Marguerite Bays (Kind überlebt unter einem Traktor, Schweiz), jeweils mit Dekret-Bulletin des Presseamts.
- **Impressum und Datenschutz ausformuliert:** Hoster Hetzner Online GmbH mit AV-Vertrag, Platzhalter in eckigen Klammern für die Betreiberangaben (Seiten zeigen „Angaben fehlen noch“, bis sie ersetzt sind). Domain `kath.club` in `deploy/.env.example`.
- **Heiligsprechungen vom 16.10.2016:** José Gabriel Brochero (Heilung Camila Brusotti, San Juan), José Sánchez del Río (Heilung Ximena Magallón, Sahuayo) und Elisabeth von der Dreifaltigkeit (Heilung Marie-Paul Stevens), jeweils mit Dekret-Bulletin des Presseamts.
- **Drei weitere Heiligsprechungswunder:** Damian de Veuster (Heilung Audrey Toguchi, Honolulu), Pater Pio (Heilung Matteo Pio Colella, San Giovanni Rotondo) und Gianna Beretta Molla (Geburt in Franca, Brasilien), jeweils mit Dekret bzw. Dekretalbrief des Heiligen Stuhls, dazu die drei Heiligen mit gemeinfreien Porträts.
- **Livebetrieb (ADR 0010).** Produktions-Image (`Dockerfile`): die API liefert die Weboberfläche unter derselben Adresse aus; beim Start laufen Migrationen und der kuratierte Import. Vorlage für einen eigenen Server in `deploy/` (Postgres, Caddy mit HTTPS, tägliche Sicherung). Neue Laufzeit-Einstellungen `TRUST_PROXY`, `CORS_ORIGINS`, `RATE_LIMIT_PER_MINUTE`, `CSP_IMG_SRC`. Seiten **Impressum** und **Datenschutz** als Gerüst, von jeder Seite verlinkt. Mitwirken-Links nur mit `VITE_CONTRIBUTIONS=on`. Anleitung und Checkliste: `docs/deployment.md`.
- **Weitere Heilige und Wunder:** Kateri Tekakwitha (Genesung Jake Finkbonner, Seattle), Marianne Cope (Heilung Sharon Smith, Syracuse), Louis und Zélie Martin (Heilung des Frühgeborenen Carmen, Valencia), Pier Giorgio Frassati (Heilung Juan Gutierrez, Camarillo) und José Gregorio Hernández (Heilung Yaxury Solórzano, Venezuela), jeweils mit Dekret des Heiligen Stuhls. Dazu drei Entscheidungen des Dikasteriums für die Glaubenslehre von 2025: Litmanová (Nihil obstat), Monte Sant’Onofrio bei Agnone (*prae oculis habeatur*, als „mit Vorbehalt“) und Dozulé (nicht übernatürlich). Vier der neuen Heiligen haben ein gemeinfreies Porträt von Wikimedia Commons.
- **Fotos für Heilige und Wunder (ADR 0007).** Neue Entität `Image` mit Pflichtangaben zu Urheber, Lizenz (nur gemeinfrei, CC0, CC BY, CC BY-SA) und Quelle; Alt-Text und Bildunterschrift übersetzbar. Die API liefert die Bilder selbst aus (`GET /v1/images/:id/{thumb|large}`), nur wenn Bild und Heiliger bzw. Wunder veröffentlicht sind. Detailseiten zeigen Titelbild und Galerie mit Bildnachweis, Listen und Karte zeigen Vorschaubilder, die neue Seite **Bildnachweise** (`GET /v1/images`) führt alle Angaben auf. Bilder kommen über `npm run images:fetch` (Wikimedia Commons, Lizenzprüfung) und `npm run import:images` herein.
- **Weitere Inhalte:** Heilung von Valeria in Florenz (Heiligsprechung Carlo Acutis), die vom Dikasterium bestätigte Ablehnung der angeblichen Erscheinungen in Trevignano Romano (erstes Beispiel für „nicht anerkannt“) und der hl. Carlo Acutis.
- **Heiligsprechungswunder:** John Henry Newman (Heilung Melissa Villalobos, Chicago), Paul VI. (ungeborenes Kind, Provinz Verona), Óscar Romero (Heilung Cecilia, El Salvador) und Charles de Foucauld (Sturz in Saumur), jeweils mit Dekret-Bulletin des Presseamts des Heiligen Stuhls.
- **Eucharistische Wunder:** Lanciano und Bolsena, als „anerkannt“ mit dem Wortlaut von Johannes Paul II. (2004) bzw. Benedikt XVI. (2010) und dem ausdrücklichen Hinweis, dass es keine förmliche Entscheidung gibt (Entscheidung des Maintainers).
- **Quellenseiten vollständig.** Jede Quelle hat jetzt eine Beschreibung (DE/EN), einen Knopf „Originalquelle öffnen“ und die Liste der Einträge, die sie belegt, mit Fundstelle und Wortlaut (ADR 0009, neues Feld `citedBy`). Belegstellen auf Wunder- und Heiligenseiten verlinken zusätzlich direkt auf das Original. Interne Kennungen und „Content-Locale“ stehen nicht mehr auf den öffentlichen Seiten.
- **Stand aus Sicht des Vatikans.** Der angezeigte kirchliche Stand jedes Wunders stützt sich jetzt auf eine Quelle des Heiligen Stuhls (vatican.va, press.vatican.va, Vatican News); bischöfliche Entscheidungen bleiben als Geschichte sichtbar. Knock und Guadalupe sind damit belegt eingeordnet.
- **Echte Inhalte über einen kuratierten Import (ADR 0008).** 16 Wunder (u. a. Lourdes, Fátima, La Salette, Knock, Banneux, Kibeho, Medjugorje, Guadalupe, das eucharistische Wunder von Legnica und vier Heilungen aus Heiligsprechungsverfahren), 6 Heilige und 29 Quellen, überwiegend vatican.va und offizielle Seiten der Wallfahrtsorte. Jede Aussage hat einen Beleg, kirchliche Entscheidungen stehen im Wortlaut. `npm run import:curated -w @kathapp/api` schreibt sie idempotent in die Datenbank; Einträge, die aus dem Datensatz verschwinden, werden soft-gelöscht.
- **Startseite ist die Karte.** Vollbildkarte unter der Menüleiste mit Suche und Standfiltern oben und der Liste der Einträge im sichtbaren Ausschnitt; auf dem Handy als aufklappbare Liste.
- **Neue Gestaltung der Weboberfläche („Pergament und Tinte“).** Mitgelieferte Schriften (Cormorant Garamond, Source Serif 4, Inter; OFL), neue Farbpalette hell und dunkel mit Nachtblau-Band, eigene Ornamente und Icons, neue Startseite, Karten statt Listenzeilen für Wunder und Heilige, Detailseite mit Seitenspalte, mobiles Menü und Fußzeile. Die Karte zeichnet ihre Grundkarte selbst aus Natural-Earth-Daten; Kartenkacheln sind nur noch optional. Siehe `docs/design/2026-12-11-gestaltung-neu.md`.
- **Ort und kirchlicher Stand eines Wunders (ADR 0006).** Wunder tragen optional Koordinaten, Genauigkeit, Land und einen übersetzbaren Ortsnamen; die Datenbank erzwingt die Regeln zusätzlich als CHECK-Constraints. Neue Entität `Recognition` hält jede kirchliche Entscheidung mit Verfahren, Einordnung, Wortlaut, Instanz und Pflicht-Beleg. Neue öffentliche Endpunkte `GET /v1/miracles` (Filter nach Stand, Land, Ausschnitt), `GET /v1/miracles/points` (Karte) und `GET /v1/saints` (Verzeichnis). Vorschläge können Ort und Anerkennung einreichen.
- **Web: Wunderseite mit Liste und Karte, Heiligenverzeichnis, Stand auf der Detailseite.** Leaflet (BSD-2) direkt, ohne `react-leaflet` (Hippocratic License). Ungefähre Orte erscheinen als gestrichelte Fläche, nicht als Punkt. Unter der Karte stehen dieselben Einträge als Liste, weil Marker per Tastatur nicht erreichbar sind.
- **OpenAPI ist jetzt eine eingecheckte Datei** (`docs/openapi.json`) statt nur eines Laufzeitendpunkts, mit `npm run openapi` zum Erzeugen und `npm run check:openapi` als CI-Tor gegen Drift
- Antwortschemata für 17 der 23 Antworten, einschließlich `GET /v1/miracles`, `/v1/miracles/points`, `/v1/saints` und der ADR-0006-Felder der Wunder-Detailseite; die übrigen sechs sind Fehlerantworten. Sie stehen einmal in `apps/api/src/openapi/schemas.ts` und werden von einem Integrationstest gegen echte HTTP-Antworten validiert, statt die Contract-Typen ein zweites Mal als Klassen hinzuschreiben

- **Auth + Suggestions vertical slice (ADR 0003):** Dev JWT login (`POST /v1/auth/dev-login`, `GET /v1/auth/me`); Nest `AuthModule` (JwtModule, Passport JWT strategy, guards, roles hierarchy admin≥reviewer≥contributor); `SuggestionsModule` + `PublishGateService` gates (`translation_required`, `citation_required`, `saint_miracle_edge_required`); shared DTOs (`AuthUser`, `AuthSession`, `SuggestionPayloadV1`, …); OpenAPI Bearer + `/v1` endpoint map; `.env.example` `AUTH_DEV_LOGIN`
- ESLint 9 flat config (`eslint.config.mjs`) covering all workspaces, plus root `lint` / `lint:fix` scripts
- Vitest in `apps/api` and `apps/web` with unit tests for the content-locale fallback chain (API `pickLocaleValue`, `normalizeContentLocale`; web `resolveContentLocale`, `contentLocaleFromSearch`)
- `apps/api/tsconfig.build.json` so `nest build` keeps tests out of `dist/`
- Root `package-lock.json` so CI `actions/setup-node` `cache: npm` and reproducible installs work
- Initial monorepo scaffold: `apps/api`, `apps/web`, `packages/shared`
- Project docs (`docs/`), CLAUDE.md hard rules, ADRs 0001–0002 (tech stack + Contract-v1)
- Docker Compose (Postgres 16, optional Redis), root workspaces, `.env.example`
- NestJS-style API stub with Prisma schema v1, health endpoint, OpenAPI stub
- Vite React TS web stub with locale routes (`/de`, `/en`), i18n stub, design tokens
- Shared Contract-v1 TypeScript types (entities, roles, edge types, suggestion states)
- Frontend Priority-3 route stubs (public search/detail/suggest; separate `/admin/:locale` tree; i18n namespaces `common`|`entity`|`admin`|`suggest`) — merged from PR #1.
- **Slice A+B (local run + vertical read):** committed Prisma init migration under `apps/api/prisma/migrations/`; `PrismaModule`; public `GET /v1/search` and `GET /v1/{saints\|miracles\|sources}/:id` (locale, translations, citations, edge chips; published-only; soft-delete excluded; empty DB → empty list / 404; no domain seed)
- Web: TanStack Query client (`VITE_API_URL`), SearchPage + EntityDetailPage wired with empty/404 states; suggest/admin remain stubs
- Minimal GitHub Actions CI (install, shared build, prisma generate, typecheck best-effort, build api+web)
- Shared DTOs: `SearchResponse`, `EntityDetailResponse`, `EdgeChip`, `CitationView`

### Added

- ADR 0004 — search result semantics and pagination (`limit` / `offset`, redefined `total`, any-locale matching)
- `GET /v1/search` accepts `limit` (default 20, max 100) and `offset`; both are clamped and echoed back in the response
- `SearchResponse` gains `limit` and `offset`; `SEARCH_DEFAULT_LIMIT` / `SEARCH_MAX_LIMIT` exported from `packages/shared`
- Web search page shows a result range and a previous/next pager
- Integration tests for `SearchService` against a real Postgres in a dedicated schema, plus a Postgres service container in CI
- Regression guard asserting the search issues a constant number of statements regardless of result count

### Fixed

- **`import:curated` nahm den Fotos die Alt-Texte.** Der Import zog alle Übersetzungen mit kuratierter Kennung zurück, die nicht im Datensatz stehen — auch Alt-Text und Bildunterschrift der Fotos, die `import:images` schreibt. Bis zum nächsten Bildimport standen die Fotos ohne Beschreibung da. Der Import fasst jetzt nur noch die Arten an, die er selbst schreibt.

- **`GET /health` reported `ok` while the database was unreachable.** It never touched Postgres, so a load balancer or uptime check acting on it would have kept sending traffic to an API that could not answer a single public route. Liveness now stays dependency-free on purpose, and a new `GET /health/ready` probes the database and answers 503 when it is down.
- **Accepted suggestions could write edges pointing at nothing.** The accept path took `fromId` and `toId` straight from the payload after only a presence check, so an edge could reference a non-existent id, a soft-deleted entity, or an entity of the wrong kind for its type (a `saint_miracle` edge ending at a Source). The read paths skip such rows silently, so the damage would have shown up as content quietly missing from pages rather than as an error. Both write paths now validate the endpoints inside the accept transaction.

### Added

- `EDGE_ENDPOINT_KINDS` in `packages/shared`: which entity kind sits at each end of a typed edge. It was previously only a comment, restated as an if-chain in the read path and not checked at all on write. Read path, write path and contract now share one definition.
- ADR 0005 (proposed) — referential integrity for graph endpoints, recording the options for enforcing this in the database rather than only in the application
- **`GET /v1/search` answered 400 unless both paging parameters were sent.** A `ParseIntPipe` on `limit` and `offset` rejected the request before it reached the service, so the plain search the web client makes was broken. It also contradicted ADR 0004, which requires malformed paging to be clamped rather than rejected. Parsing and clamping now happen in the service, where the ADR's rule already lived.

### Added

- HTTP-level tests for `GET /v1/search`. The regression above was invisible to the service tests because the defect sat in a controller pipe.
- `configureApp()` in `apps/api/src/bootstrap.ts`: the global configuration `main.ts` applies, extracted so tests boot an app configured like production. The first version of the HTTP test passed against the bug because it built the module without the global pipes.
- `unplugin-swc` for the API test run, so decorator metadata is emitted and NestJS dependency injection works under Vitest

- **The role hierarchy was written out twice**, once in `apps/api` and once in `apps/web`, and in neither case in `packages/shared`. That is the authorization model, not a cosmetic DTO: a role inserted into the hierarchy on one side only would have left the UI and the guards disagreeing about who may do what. `roleAtLeast` now lives in `packages/shared` with tests; both apps import it.
- **`packages/shared` could not be imported for its values from the web app.** It emitted CommonJS only and its `exports` map had no `import` condition, so Vite found no named exports. It went unnoticed because the web app had until now imported only types. The package is built dual (CJS for the Nest API, ESM for Vite).
- **An expired token left the UI claiming the user was signed in.** The session was only revalidated on page load, so a token expiring mid-session produced failing requests behind a signed-in shell. `apiFetch` now clears the stored session on a 401 and notifies the auth provider. A 403 leaves the session alone, since that means the wrong role rather than a bad token.
- **The suggestion form offered German and English only**, although Contract-v1 treats the content locale as an open string and the server accepts any tag. Latin source terms were unsubmittable. The field is now free text with suggestions.

### Added

- Vitest in `packages/shared`; the root `npm test` now covers all three workspaces
- Web tests run under jsdom, so browser storage behaviour is testable
- Regression tests for translation key parity between German and English

- **Draft sources leaked onto public detail pages.** `GET /v1/{saints|miracles|sources}/:id` filtered a citation's source by `deletedAt` but never by `status`, so the author, year, shelfmark and URL of an unpublished source were served publicly through the citation chip. Citations whose source is not published are now hidden entirely: a citation is provenance, and without a published source it has no verifiable backing.
- **The entity detail path issued three queries per relation.** Source titles, publish checks for edge targets and related labels were fetched one at a time. A detail response now costs seven statements regardless of how many citations and edges the entity carries, guarded by a regression test.
- **Integration test files shared one schema while running in parallel** and truncated each other's fixtures. `fileParallelism` is disabled for the API suite.

- **Search `total` was the page size, not the number of matches.** It was assigned `items.length`, so a client could not distinguish "3 results exist" from "3 of many were returned".
- **Drafts could push published entities out of search results.** Translation rows were fetched with `take: 200` and only filtered by `status = published` afterwards, so a curation backlog silently hid published entities. The publish filter now lives inside the query.
- **Search only matched German and English translations.** The locale list was hardcoded to `['de','en']` although `ContentLocale` is an open string, making Latin source terms unfindable. Matching now covers every locale; the requested locale still governs only what is displayed.
- **Search issued two queries per candidate.** A search now costs three statements in total, whatever the result count.
- **The documented local setup could not work.** Nothing in the repo ever loaded a `.env`: `apps/api` scripts run with `cwd=apps/api`, while the README creates the file at the repository root, so `prisma migrate deploy`, `prisma generate` and `npm run dev:api` all failed with `Environment variable not found: DATABASE_URL`. The `dev` and `prisma:*` scripts now load the root `.env` through `dotenv-cli`.

### Changed

- **CI is now enforcing.** Typecheck no longer runs with `continue-on-error`; lint and test are real blocking steps; install uses `npm ci`. Each gate was verified to fail on broken input.
- `lint` / `test` echo stubs removed from all three workspaces — they reported success without running anything
- `typecheck` now covers `test/` in `apps/api` and `apps/web`
- README updated with structure tree and run instructions
- AGENTS.md updated to point at CLAUDE.md and bot role notes
- **Contract-v1 align:** `packages/shared` + Prisma schema — EdgeType `saint_miracle`|`miracle_source`|`saint_source`; PublishStatus `draft`|`published` on Saint/Miracle/Source; Translation-backed names/titles; Citation `locus`/`excerpt`/`excerptLatin`; Edge `fromId`/`toId` + optional `citationId`/`note`; glossary Publish-Gates
- `.env.example`: `VITE_API_URL` (replaces `VITE_API_BASE_URL`); API CORS for Vite origin
- `docs/development.md` + README run section: copy-paste migrate/deploy + search/detail steps
- CI watch hardened: lockfile + npm cache; Actions notify on new green/red run ids
