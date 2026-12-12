# KathApp

Eine öffentliche Web-App über die **Wunder der katholischen Kirche**: wo sie
geschehen sind, was die Kirche über sie entschieden hat, und welche Heiligen
mit ihnen verbunden sind. Jede Aussage ist belegt, jede kirchliche Entscheidung
steht im Wortlaut neben ihrer Quelle.

Geplante Adresse: **kath.club** (noch nicht online, siehe
[`docs/deployment.md`](docs/deployment.md)).

## Was die App heute kann

- **Karte als Startseite.** Die Weltkarte füllt den Bildschirm. Oben stehen
  Suche und Filter, links die Einträge im sichtbaren Ausschnitt (auf dem Handy
  als aufklappbare Liste). Ungefähre Orte erscheinen als Fläche, nicht als
  falsch genauer Punkt.
- **Kirchlicher Stand aus Sicht des Vatikans.** Jedes Wunder ist eingeordnet
  als *Anerkannt*, *In Prüfung*, *Mit Vorbehalt*, *Nicht anerkannt* oder
  *Stand unbekannt*. Der aktuelle Stand stützt sich auf eine Quelle des
  Heiligen Stuhls; bischöfliche Entscheidungen bleiben als Verlauf sichtbar.
- **„Anerkannt“ in drei Stufen.** Selig-/Heiligsprechung, Papst / Vatikan,
  nur Bischof — filterbar und auf der Karte unterscheidbar
  ([ADR 0011](docs/decisions/0011-approval-level.md)).
- **Wunderliste und Heiligenverzeichnis**, gegenseitig verlinkt.
- **Quellenseiten** mit Beschreibung, Link zum Original und allen Einträgen,
  die die Quelle belegt.
- **Fotos** aus freien Quellen (meist Wikimedia Commons), mit Urheber und
  Lizenz unter jedem Bild und auf der Seite *Bildnachweise*.
- **Deutsch und Englisch**, helles und dunkles Erscheinungsbild,
  Tastaturbedienung und geprüfte Kontraste.

Inhaltlicher Stand Dezember 2026: rund 40 Wunder, 25 Heilige, 90 Quellen und
30 Fotos. Die Daten liegen in [`apps/api/curated/`](apps/api/curated/README.md)
und werden dort geprüft und gepflegt.

## Grundsätze

1. **Nichts wird erfunden.** Kein Heiliger, kein Wunder, kein Zitat ohne Beleg.
   Was sich nicht belegen lässt, fehlt — die App zeigt dann „unbekannt“.
2. **Die App urteilt nicht selbst.** Sie gibt wieder, was die Kirche
   entschieden hat, im Wortlaut und mit Quelle. Auch eine Anerkennung erklärt
   in der Regel nicht die Übernatürlichkeit eines Ereignisses, und die Seite
   sagt das.
3. **Nichts kommt von fremden Servern.** Schriften, Karte, Fotos und Skripte
   liefert die App selbst aus. Kein Aufruf verrät die IP-Adresse eines
   Besuchers an Dritte.
4. **Freie Software.** GPL-3.0; jede Abhängigkeit und jedes Bild muss dazu
   passen.

Ausführlich: [`docs/vision.md`](docs/vision.md).

## Aufbau

```
KathApp/
├── apps/
│   ├── api/                 # NestJS + Prisma + Postgres; liefert im Betrieb auch die Web-App aus
│   │   └── curated/         # Die echten Inhalte: Wunder, Heilige, Quellen, Fotos
│   └── web/                 # React + Vite + TanStack + Tailwind + Leaflet, DE/EN
├── packages/
│   └── shared/              # Gemeinsame Typen und Regeln für api und web (Contract-v1)
├── deploy/                  # Server-Vorlage: Postgres, Caddy (HTTPS), tägliche Sicherung
├── docs/                    # Vision, Architektur, Entscheidungen (ADRs), Gestaltung
├── scripts/                 # Doku-Linkprüfung, Smoke-Test des Images
├── Dockerfile               # Produktions-Image (API + Web in einem Container)
├── docker-compose.yml       # Postgres 16 für die Entwicklung
├── CLAUDE.md                # Harte Regeln für alle, die hier arbeiten
└── AGENTS.md                # Hinweise für KI-Agenten
```

## Lokal starten

Voraussetzungen: Node.js 20+, Docker.

```bash
cp .env.example .env
docker compose up -d                       # Postgres

npm install
npm run build -w @kathapp/shared
npm run prisma:generate -w @kathapp/api
npm run prisma:migrate:deploy -w @kathapp/api

npm run import:curated -w @kathapp/api     # die echten Inhalte
npm run import:images -w @kathapp/api      # die Fotos (nach dem Inhalte-Import)

npm run dev:api                            # http://localhost:3000 (API, /docs = OpenAPI)
npm run dev:web                            # http://localhost:5173/de (die Karte)
```

Ohne den Import ist die Datenbank leer, und die App zeigt leere Listen. Das ist
Absicht: es gibt keine Beispieldaten, die wie echtes Wissen aussehen.

Alle Skripte, Einstellungen und Tests: [`docs/development.md`](docs/development.md).
Livebetrieb: [`docs/deployment.md`](docs/deployment.md).

## Vor jedem Merge

```bash
npm run lint && npm run check:docs && npm run typecheck && npm test && npm run build && npm run check:openapi
```

Die CI fährt dieselben sechs Prüfungen und baut zusätzlich das
Produktions-Image samt Smoke-Test. Maßgeblich ist der Rückgabewert, nicht die
Textausgabe.

## Dokumentation

Einstieg: **[`docs/README.md`](docs/README.md)** — dort steht auch, wohin man
was schreibt.

- [Vision und Nicht-Ziele](docs/vision.md) · [Roadmap](docs/roadmap.md)
- [Architektur](docs/architecture.md) · [Glossar](docs/glossary.md) · [Konventionen](docs/conventions.md)
- [Entwicklung](docs/development.md) · [Livebetrieb](docs/deployment.md)
- [Entscheidungen (ADRs)](docs/decisions/) · [Gestaltung](docs/design/2026-12-11-gestaltung-neu.md)
- [Lessons Learned](docs/lessons-learned.md)
- [CONTRIBUTING.md](CONTRIBUTING.md) · [SECURITY.md](SECURITY.md) · [CHANGELOG.md](CHANGELOG.md)

## Lizenz

GNU General Public License v3.0 (**GPL-3.0**) — siehe [`LICENSE`](LICENSE).
Schriften stehen unter der SIL Open Font License, die Kartengrundlage (Natural
Earth) ist gemeinfrei, die Fotos tragen ihre eigene freie Lizenz (siehe
*Bildnachweise* in der App).

## Wer dahintersteht

Maintainer ist **Jarod** ([@Jarod1230](https://github.com/Jarod1230)). Er
entscheidet über Inhalte, Gestaltung und Prioritäten. Ein großer Teil der
Umsetzung entsteht mit KI-Agenten (Claude) nach den Regeln in
[`CLAUDE.md`](CLAUDE.md); jede Änderung läuft als Pull Request durch die CI.
