# ADR 0008 — Kuratierter Import echter Inhalte

- **Status:** Accepted
- **Date:** 2026-12-11
- **Angenommen:** 2026-12-11 vom Maintainer, der den Auftrag gab, die
  Platzhalter durch echte, belegte Inhalte zu ersetzen und dafür einen
  reproduzierbaren Import zu bauen.
- **Relates to:** `CLAUDE.md` (Domain Integrity), `docs/decisions/0002-contract-v1.md`,
  `docs/decisions/0006-miracle-location-and-recognition.md`,
  ADR 0007 (Bilder, eigener Import)
- **Ändert:** Nichts am Contract, nichts am Schema. Neu ist ein Schreibweg
  neben dem Vorschlags-Workflow.

## Kontext

`CLAUDE.md` erlaubt Wissensinhalte nur über den Vorschlags-Workflow „oder
autorisierte kuratierte Importe“. Einen solchen Import gab es bisher nicht.
Die Anwendung war deshalb leer bzw. nur mit Testdaten gefüllt.

Für den Start braucht es eine Grundauswahl echter Wunder und Heiliger. Diese
über Dutzende einzelner Vorschläge im Review-Bildschirm einzupflegen, ist
fehleranfällig und nicht wiederholbar: eine neue Datenbank stünde wieder leer
da.

## Entscheidung

1. **Die Inhalte liegen als JSON im Repository**, unter `apps/api/curated/`:
   `sources.json`, `saints.json`, `miracles.json`. Jede Änderung daran kommt
   über einen Pull Request; der Pull Request ist das Review.
2. **Quellenpflicht im Format.** Jeder Heilige, jedes Wunder und jede
   Anerkennung braucht mindestens eine Citation auf eine Quelle mit
   https-URL. Titel, Zusammenfassung, Name, Kurzbiographie und entscheidende
   Instanz sind auf Deutsch und Englisch Pflicht. Koordinaten brauchen eine
   `locationNote`, die sagt, woher sie stammen.
3. **Der Wortlaut bleibt Wortlaut.** `determination` und `excerpt` sind
   Zitate aus der Quelle, in deren Sprache. Eine Zusammenfassung in eigenen
   Worten gehört in `summary`, nie in diese Felder. Fehlt ein wörtliches
   Zitat, bleibt das Feld leer.
4. **Stabile IDs.** Jede Zeile bekommt die ID `cur_<art>_<schlüssel>`
   (`curatedId` in `apps/api/src/curated/ids.ts`). Ein zweiter Lauf ändert
   dieselben Zeilen, statt neue anzulegen. Andere Importe (Bilder, ADR 0007)
   adressieren Wunder und Heilige über dieselbe Regel.
5. **Entfernen heißt soft-delete.** Eine `cur_`-Zeile, die nicht mehr im
   Datensatz steht, bekommt `deletedAt`. Zeilen ohne `cur_`-Präfix — alles,
   was über Vorschläge hereinkam — fasst der Import nie an.
6. **Dieselben Regeln wie der Schreibweg.** Vor dem Schreiben prüft
   `validateDataset` den ganzen Datensatz ohne Datenbank, danach prüft der
   Import die Publish-Gates aus `publish-gates.ts`. Was der Lesepfad still
   ausblenden würde — eine Citation auf eine unveröffentlichte Quelle, eine
   Kante zu einem unveröffentlichten Heiligen —, lehnt der Import ab
   (`CLAUDE.md`: „What the read path skips silently, the write path must
   reject“). Der gesamte Lauf ist eine Transaktion.
7. **Reihenfolge der Anerkennungen.** Der Datensatz führt die Anerkennungen
   eines Wunders chronologisch, die letzte ist der aktuelle Stand. Weil ADR
   0006 den aktuellen Stand am jüngsten `createdAt` festmacht, setzt der
   Import `createdAt` bei jedem Lauf aus dieser Reihenfolge.

Ausführen: `npm run import:curated -w @kathapp/api` (schreibt in die Datenbank
aus `DATABASE_URL`), nur prüfen: `npm run check:curated -w @kathapp/api`.
Ein Unit-Test validiert den eingecheckten Datensatz bei jedem CI-Lauf, ein
Integrationstest importiert ihn in die Testdatenbank.

### Einordnung der Inhalte

Die Anzeigegruppe `standing` folgt ADR 0006 und dessen Nachtrag: *Nihil
obstat* zählt zu `approved`, immer mit Wortlaut. Ältere bischöfliche
Anerkennungen (vor den Normen von 2024) stehen ebenfalls unter `approved` mit
ihrem eigenen Wortlaut. Wo es keine belegte Entscheidung gibt, bekommt ein
Wunder **keine** Anerkennung und erscheint als „unbekannt“ — das ist ehrlicher
als eine erfundene Zuordnung.

## Verworfen

- **Import über Vorschläge** (`Suggestion`-Zeilen anlegen und annehmen). Hätte
  den Workflow wiederverwendet, ist aber nicht wiederholbar: Vorschläge haben
  keine stabile Identität, ein zweiter Lauf würde alles doppelt anlegen.
- **SQL-Seed.** Schwer zu prüfen, umgeht jede Validierung.
- **Koordinaten aus einem Online-Geocoder zur Laufzeit.** Nicht
  reproduzierbar, und die Antwort ist nicht im Review sichtbar. Die
  Koordinaten stehen fest im Datensatz; Herkunft siehe `locationNote`.

## Folgen

- Neue Inhalte kommen per PR in die JSON-Dateien oder wie bisher über
  Vorschläge. Beide Wege bestehen nebeneinander.
- Ein Wunder, das im Datensatz gelöscht wird, verschwindet nach dem nächsten
  Importlauf von der Seite. Kanten aus Vorschlägen, die darauf zeigen, werden
  vom Lesepfad dann übersprungen.
- `docs/development.md` verweist für eine gefüllte Datenbank auf den Import.

## Nachtrag 2026-12-11 — Stand aus Sicht des Heiligen Stuhls

Entscheidung des Maintainers: **„Alles aus der Sicht des Vatikans.“**

- Der angezeigte Stand eines Wunders ist die letzte veröffentlichte
  Anerkennung (ADR 0006). Sie muss eine Quelle des Heiligen Stuhls zitieren,
  also eine Adresse unter `.va` (vatican.va, press.vatican.va,
  vaticannews.va). `validateDataset` erzwingt das.
- Frühere Einträge dürfen Bistum oder Wallfahrtsort zitieren; sie bilden die
  Geschichte auf der Detailseite.
- `approved` heißt hier: eine Stelle des Heiligen Stuhls nennt die Erscheinung
  oder das Wunder anerkannt, oder spricht in einem eigenen Dokument von ihr
  als Tatsache (z. B. Papstbrief „die Erscheinung von …“). Was die Quelle
  genau sagt, steht im Wortlaut in `determination`. Eine Wallfahrt, ein
  Papstbesuch oder ein Heiligtumstitel allein genügt nicht.
- Findet sich keine Stelle des Heiligen Stuhls, bekommt das Wunder keinen
  aktuellen Stand und erscheint als „unbekannt“.
