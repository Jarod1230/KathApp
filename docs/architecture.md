# Architektur — KathApp

## Monorepo

```
KathApp/
├── apps/
│   ├── api/          # NestJS + Prisma + Postgres
│   │   ├── curated/  # Kuratierte Inhalte (JSON) und Fotos (media/)
│   │   └── prisma/   # Schema und eingecheckte Migrationen
│   └── web/          # React + Vite + TanStack Router/Query + Tailwind + Radix + Leaflet + i18n
├── packages/
│   └── shared/       # Contract-v1: Typen, Konstanten und Regeln für api und web
├── deploy/           # Compose-Vorlage für den eigenen Server (Postgres, Caddy, Sicherung)
├── docs/             # Vision, Architektur, ADRs, Gestaltung, OpenAPI
├── scripts/          # check-doc-links.mjs, smoke-test.sh
├── Dockerfile        # Produktions-Image
├── docker-compose.yml
└── package.json      # npm workspaces
```

Stack-Entscheidung: [ADR 0001](decisions/0001-tech-stack.md).

## Domänenmodell

Die Entitäten sind Knoten und typisierte Verknüpfungen eines Graphen
(Contract-v1, [ADR 0002](decisions/0002-contract-v1.md)), erweitert durch
ADR 0006, 0007 und 0011. Felder im Einzelnen: [`glossary.md`](glossary.md).

| Entität | Rolle |
| --- | --- |
| Saint | Heiliger (Person) |
| Miracle | Wunder oder Erscheinung, optional mit Ort und Land |
| Recognition | Eine kirchliche Entscheidung über ein Wunder, mit Verfahren, Einordnung, Stufe und Pflicht-Beleg (ADR 0006, 0011) |
| Source | Quelle: Dokument, Seite, Buch, Archivstück |
| Citation | Konkrete Belegstelle in einer Quelle, mit Wortlaut |
| Edge | Typisierte Verknüpfung, z. B. Heiliger ↔ Wunder |
| Translation | Übersetzbare Felder (Name, Titel, Zusammenfassung …) je Sprache |
| Image | Foto zu einem Heiligen oder Wunder, mit Urheber, Lizenz und Quelle (ADR 0007) |
| Suggestion | Vorgeschlagene Änderung, die geprüft wird |

Jede persistierte Entität hat `status` (`draft` | `published`), Soft-Delete
(`deletedAt`) und `updatedAt`. `published` heißt „in dieser App sichtbar“ — nie
„von der Kirche anerkannt“; das steht ausschließlich in Recognition.

### Kirchlicher Stand

Der angezeigte Stand eines Wunders ist die **neueste veröffentlichte
Recognition, deren Beleg und Quelle ebenfalls veröffentlicht sind**. Ohne eine
solche ist der Stand *unbekannt*. Die Stufe von „Anerkannt“
(Selig-/Heiligsprechung, Papst / Vatikan, nur Bischof) leitet `approvalLevelOf`
in `packages/shared` aus Verfahren und Instanz ab — API und Web benutzen
dieselbe Funktion.

## Wie Inhalte hineinkommen

Es gibt genau zwei Wege, und beide prüfen, bevor etwas öffentlich wird:

1. **Kuratierter Import** ([ADR 0008](decisions/0008-curated-import.md)).
   `apps/api/curated/*.json` ist die Quelle der Wahrheit für die Startinhalte.
   `npm run check:curated` prüft den Datensatz ohne Datenbank (u. a. Beleg des
   Heiligen Stuhls für den aktuellen Stand, Stufe Pflicht),
   `import:curated` schreibt ihn idempotent, `import:images` danach die Fotos.
   Kennungen sind stabil (`cur_<art>_<key>`).
2. **Vorschlagsweg.** Ein Contributor reicht eine Suggestion ein, ein Reviewer
   nimmt sie an oder lehnt sie ab. Beim Annehmen laufen die Publish-Gates
   (Übersetzung, Beleg, gültige Verknüpfungsziele).

Eine leere Datenbank ist ein gültiger Zustand; es gibt keine Beispieldaten.

## Öffentlicher Lesepfad

Jede öffentliche Abfrage filtert `status = published` und `deletedAt IS NULL`
**auf jedem Sprung**: das Wunder, seine Belege, deren Quellen, verknüpfte
Heilige, Fotos. Was der Lesepfad still überspringt, muss der Schreibpfad
ablehnen.

Die Weboberfläche (`apps/web`):

| Pfad | Seite |
| --- | --- |
| `/:locale` | Startseite = Vollbildkarte mit Suche, Standfiltern und Liste im Ausschnitt |
| `/:locale/miracles`, `/:locale/miracles/:id` | Wunderliste (Liste oder Karte) und Wunderseite mit Stand, Verlauf, Belegen, Fotos |
| `/:locale/saints`, `/:locale/saints/:id` | Heiligenverzeichnis und Heiligenseite |
| `/:locale/sources/:id` | Quellenseite mit allem, was sie belegt |
| `/:locale/search` | Freitextsuche über alle Arten |
| `/:locale/credits`, `/imprint`, `/privacy` | Bildnachweise, Impressum, Datenschutz |
| `/:locale/suggest`, `/admin/:locale/…` | Vorschlagen und Prüfen; im Livebetrieb ausgeblendet |

Die Sprache der Oberfläche steht in der Adresse (`/de`, `/en`); die Sprache der
Inhalte ist davon getrennt ([`conventions.md`](conventions.md)).

## Betrieb

- **Entwicklung:** Postgres über `docker-compose.yml`, API und Web getrennt im
  Watch-Modus (`npm run dev:api`, `npm run dev:web`).
- **Livebetrieb** ([ADR 0010](decisions/0010-production-deployment.md)): ein
  Container. Beim Start laufen Migrationen, der kuratierte Import und der
  Bildimport; danach liefert die API unter derselben Adresse auch die
  Weboberfläche aus. Davor Caddy für HTTPS, daneben Postgres und eine tägliche
  Sicherung (`deploy/`).
- **Keine Anfragen an Dritte:** Schriften, Kartengrundlage (Natural Earth) und
  Fotos kommen vom eigenen Server; die Content-Security-Policy erlaubt nur
  `'self'`.
- **Redis** ist als optionales Compose-Profil vorgesehen, wird aber nicht
  benutzt.

## Rollen

| Rolle | Darf |
| --- | --- |
| `viewer` | Veröffentlichte Inhalte lesen (ohne Anmeldung) |
| `contributor` | Vorschläge einreichen |
| `reviewer` | Vorschläge annehmen oder ablehnen |
| `admin` | Alles im Adminbereich |

Die Rangfolge steht einmal in `packages/shared` (`roleAtLeast`).

## Erweiterungspunkte (Contract-v1)

- Versionierte API unter `/v1/`; neue Felder kommen additiv dazu
- `entityType` an Suggestions und polymorphen Verweisen
- `Edge.type` als erweiterbare Aufzählung
- `Suggestion.schemaVersion` für neue Vorschlagsformen
- Soft-Delete und `updatedAt` an allen Entitäten

## Grenzen zwischen den Paketen

- `packages/shared` ist die **einzige Quelle für Typen und Regeln**, die API und
  Web teilen (DTOs, Rollenrang, Kantenenden, Anerkennungsstufe).
- Die API besitzt die Persistenz (Prisma) und bildet auf die geteilten DTOs ab.
- Das Web erfindet keine parallelen Domänentypen.
- Antwortschemata für OpenAPI stehen einmal in
  `apps/api/src/openapi/schemas.ts` und werden gegen echte Antworten geprüft.
