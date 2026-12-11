# ADR 0010 — Betrieb: ein Container, eine Adresse

- **Status:** Accepted
- **Date:** 2026-12-11
- **Angenommen:** 2026-12-11 im Rahmen des Auftrags „Veröffentlichung im
  Internet vorbereiten“ (Maintainer-Freigabe für selbstständiges Arbeiten).
  Die Wahl des Anbieters bleibt beim Maintainer, siehe
  [`deployment.md`](../deployment.md).
- **Relates to:** `docs/decisions/0001-tech-stack.md`,
  `docs/decisions/0003-dev-jwt-login.md`, `docs/decisions/0008-curated-import.md`
- **Ändert:** Keine Schnittstelle, kein Schema, keine Rolle. Neu sind ein
  Produktions-Image, Laufzeit-Variablen und zwei öffentliche Seiten
  (Impressum, Datenschutz).

## Kontext

KathApp besteht aus einer NestJS-API, einer React-Weboberfläche (statische
Dateien nach dem Build) und Postgres. Für den Livebetrieb fehlten ein
Produktions-Build, ein Startablauf mit Migrationen und Import, Einstellungen
für den Betrieb hinter einem Proxy und die in Deutschland vorgeschriebenen
Seiten.

## Entscheidung

1. **Ein Image für API und Web.** Die API liefert die gebaute Weboberfläche
   selbst aus (`WEB_DIST_DIR`). Web und API laufen unter derselben Adresse;
   die Weboberfläche wird mit `VITE_API_URL=/` gebaut. Damit entfallen CORS,
   ein zweiter Webserver und eine zweite Domain. Pfade unter `/v1`, `/health`
   und `/docs` gehören der API — auch ihre 404 —, alles andere bekommt die
   `index.html` der Weboberfläche.
2. **Start = Migration, Import, API** (`apps/api/scripts/docker-start.sh`).
   Schlägt die Migration fehl, startet der Container nicht. Der kuratierte
   Import (ADR 0008) und der Bildimport (ADR 0007) laufen bei jedem Start; beide
   sind idempotent. `CURATED_IMPORT=off` überspringt sie.
3. **Laufzeit-Einstellungen fallen zur sicheren Seite**
   (`apps/api/src/runtime-config.ts`): `TRUST_PROXY` ist eine Anzahl Proxys
   und sonst 0 (sonst könnte jeder Client seine IP-Adresse per
   `X-Forwarded-For` wählen und das Rate-Limit umgehen); `CORS_ORIGINS=none`
   schaltet CORS ab; `CSP_IMG_SRC` nimmt nur `https://`-Origins.
4. **Mitwirken ist im Livebetrieb ausgeblendet**, solange es keine echten
   Konten gibt (`VITE_CONTRIBUTIONS=on` blendet es ein). Die einzige Anmeldung
   ist der Dev-Login, der außerhalb der Entwicklung aus ist (ADR 0003); ein
   Knopf „Anmelden“, der nur scheitern kann, wäre schlechter als keiner.
5. **Impressum und Datenschutz** sind Seiten der Weboberfläche
   (`/de/imprint`, `/de/privacy`), von jeder Seite aus verlinkt. Die
   Betreiberangaben stehen in `apps/web/src/legal/operator.ts`; fehlen sie,
   zeigen die Seiten das sichtbar an. Die Datenschutzerklärung beschreibt, was
   der Code tut; wer daran etwas ändert (Analyse, Fremdinhalte, Konten), ändert
   sie mit.
6. **Vorlage für einen eigenen Server** in `deploy/`: App, Postgres, Caddy
   (HTTPS über Let's Encrypt) und eine tägliche Datenbanksicherung.
7. **CI baut und startet das Image** (Job `image`) und prüft mit
   `scripts/smoke-test.sh`, dass Migration, Import, Weboberfläche und API
   zusammen funktionieren.

## Verworfene Alternativen

- **Getrennte Dienste für Web (statisches Hosting/CDN) und API.** Schneller
  bei viel Verkehr, aber zwei Deployments, CORS und zwei Adressen. Bleibt
  möglich: `WEB_DIST_DIR` weglassen und `CORS_ORIGINS` setzen.
- **nginx im Image vor der API.** Ein zweiter Prozess im Container für
  Aufgaben, die Express mit `useStaticAssets` schon erledigt.
- **Import nur von Hand.** Eine neue Datenbank stünde leer da, und eine
  Aktualisierung der kuratierten Inhalte bräuchte einen zusätzlichen Schritt
  auf dem Server.

## Folgen

- Eine Änderung an den kuratierten Daten wird mit dem nächsten Deploy
  veröffentlicht.
- Kartenkacheln eines Drittanbieters brauchen zwei Einstellungen:
  `VITE_MAP_TILE_URL` (Build) und `CSP_IMG_SRC` (Laufzeit).
- Vor dem Livegang müssen die Betreiberangaben eingetragen sein; die
  Checkliste steht in [`deployment.md`](../deployment.md).
