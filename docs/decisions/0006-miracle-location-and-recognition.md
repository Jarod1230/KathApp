# ADR 0006 — Ort und kirchlicher Anerkennungsstatus eines Wunders

- **Status:** Accepted
- **Date:** 2026-12-11
- **Angenommen:** 2026-12-11 vom Maintainer, der die Umsetzung ausdrücklich
  freigegeben und die offenen Designfragen zur gesammelten Rückmeldung nach
  der Umsetzung zurückgestellt hat. Die vorgeschlagenen Antworten unten gelten,
  bis er anders entscheidet.
- **Relates to:** `docs/decisions/0002-contract-v1.md`, `docs/decisions/0004-search-pagination.md`, `docs/decisions/0005-graph-referential-integrity.md`
- **Ändert:** Contract-v1 additiv (neue Felder an `Miracle`, neue Entität `Recognition`, neuer Listen-Endpunkt). Nichts wird umbenannt oder entfernt.

## Kontext

Das Projektziel verlangt zwei Dinge, die Contract-v1 nicht abbilden kann:

1. **Eine Kartenansicht.** `Miracle` trägt heute nur `status` und `approxDate`.
   Es gibt keinen Ort, keine Koordinaten, kein Land.
2. **Den kirchlichen Anerkennungsstatus** („anerkannt“, „in Prüfung“ …).
   `Miracle.status` ist `PublishStatus` (`draft` | `published`) und beschreibt
   ausschließlich, ob die Redaktion *dieser App* den Eintrag freigegeben hat.
   Ein Wunder kann veröffentlicht sein und kirchlich abgelehnt — die beiden
   Achsen dürfen nie in einem Feld landen.

Dazu kommt: **Öffentlich durchblättern geht nicht.** `GET /v1/search` liefert
ohne Suchbegriff eine leere Liste, und es gibt keinen Listen-Endpunkt. Eine
Karte braucht genau das: alle veröffentlichten Wunder mit Koordinaten,
gefiltert.

### Fachlicher Hintergrund, soweit belegt

„Kirchlich anerkannt“ ist kein einheitlicher Vorgang. Mindestens zwei Wege
haben unterschiedliche Instanzen und unterschiedliche Ergebnisse:

- **Mutmaßlich übernatürliche Phänomene** (Erscheinungen, Botschaften u. Ä.).
  Seit den *Normen für das Vorgehen bei der Unterscheidung mutmaßlicher
  übernatürlicher Phänomene* des Dikasteriums für die Glaubenslehre vom
  17.05.2024 schlägt der Diözesanbischof eine von sechs Bestimmungen vor
  (Art. 18), das Dikasterium bestätigt sie oder nicht (Art. 20):
  *Nihil obstat*, *Prae oculis habeatur*, *Curatur*, *Sub mandato*,
  *Prohibetur et obstruatur*, *Declaratio de non supernaturalitate*.
  Die Normen halten ausdrücklich fest, dass die Kirche in der Regel **keine**
  Übernatürlichkeit erklärt, auch nicht bei einem *Nihil obstat*
  (Abschnitt I, Nr. 23).
  Quelle: [vatican.va](https://www.vatican.va/roman_curia/congregations/cfaith/documents/rc_ddf_doc_20240517_norme-fenomeni-soprannaturali_en.html)
- **Wunder in Selig- und Heiligsprechungsverfahren.** Eigenes Verfahren mit
  eigener Instanz. Die Einzelheiten werden hier bewusst nicht ausgeführt; sie
  gehören belegt in die Inhalte, nicht in einen ADR.

Ältere Entscheidungen (vor 2024) verwenden andere Formeln. Eine Abbildung jeder
historischen Formel auf die sechs Kategorien von 2024 wäre eine erfundene
Gleichsetzung.

**Folge für das Modell:** Die App darf nicht von sich aus „anerkannt“ sagen.
Sie speichert, *welche* Instanz *was* entschieden hat, im Wortlaut und mit
Beleg, und ordnet das für die Anzeige einer groben, ausdrücklich als
Vereinfachung gekennzeichneten Gruppe zu.

## Entscheidung

### 1. Ort am Wunder

`Miracle` bekommt optionale Felder:

| Feld | Typ | Bedeutung |
| --- | --- | --- |
| `latitude` | `Decimal(9,6)?` | WGS 84 |
| `longitude` | `Decimal(9,6)?` | WGS 84 |
| `locationPrecision` | `LocationPrecision?` | `exact` \| `locality` \| `region` \| `country` |
| `countryCode` | `String?` | ISO 3166-1 alpha-2, heutiger Staat |

Der Ortsname ist übersetzbar und läuft wie Titel und Zusammenfassung über
`Translation` (neues Feld `placeName`), nicht als Spalte.

`locationPrecision` ist Pflicht, sobald Koordinaten gesetzt sind. Viele
historische Orte sind nur auf Ort oder Region genau bekannt; die Karte muss
einen Marker „irgendwo in dieser Region“ anders zeichnen können als einen
genauen Punkt, sonst behauptet sie Genauigkeit, die es nicht gibt.

**Verworfen für jetzt: eigene Entität `Place`.** Sie wäre richtig, sobald
mehrere Wunder denselben Ort teilen und der Ort eine eigene Seite bekommen soll
(Wallfahrtsorte). Sie ist aber eine neue Entität in Contract-v1, eine neue
Kantenart und ein eigenes Publish-Gate. Die Felder oben lassen sich später
verlustfrei in eine `Place`-Entität überführen.

### 2. Anerkennung als eigene Entität `Recognition`

Ein Wunder kann mehrere Verfahren und Entscheidungen über die Zeit haben
(Prüfung eröffnet, später Bestimmung erteilt, später geändert). Deshalb keine
Spalte am Wunder, sondern eine eigene Entität:

```prisma
enum RecognitionTrack {
  alleged_phenomenon   // Normen des DDF (2024) und Vorläufer
  cause_of_saints      // Selig-/Heiligsprechungsverfahren
  other                // z. B. reine Diözesanentscheidung, unklar
}

enum RecognitionStanding {
  under_examination    // Verfahren läuft
  approved             // positive Entscheidung der zuständigen Instanz
  cautioned            // zugelassen mit Vorbehalt / unter Aufsicht
  not_approved         // negativ entschieden
}

model Recognition {
  id            String              @id @default(cuid())
  status        PublishStatus       @default(draft)
  miracleId     String
  miracle       Miracle             @relation(fields: [miracleId], references: [id])
  track         RecognitionTrack
  standing      RecognitionStanding
  /// Entscheidungsformel im Wortlaut der Quelle, z. B. "Nihil obstat".
  determination String?
  /// Wie Miracle.approxDate: frei, weil historische Daten ungenau sind.
  decidedOn     String?
  citationId    String
  citation      Citation            @relation(fields: [citationId], references: [id])
  createdAt     DateTime            @default(now())
  updatedAt     DateTime            @updatedAt
  deletedAt     DateTime?

  @@index([miracleId])
  @@index([standing])
}
```

Die entscheidende Instanz (Bistum, Dikasterium …) ist übersetzbar und läuft über
`Translation` (Feld `authority`).

Regeln:

- **`citationId` ist Pflicht.** Ein Anerkennungsstatus ohne Beleg ist genau die
  Art erfundener Domänenfakt, die `CLAUDE.md` verbietet.
- **`standing` ist die Anzeigegruppe, `determination` die Wahrheit.** Die
  Oberfläche zeigt beides: die Gruppe als Farbe/Filter, den Wortlaut daneben.
  Wo die Zuordnung strittig ist, entscheidet der Reviewer, nicht der Code.
- **Kein „kein Verfahren“-Wert.** Fehlt eine veröffentlichte `Recognition`,
  ist der Stand *unbekannt*, und so wird er angezeigt. Das ist ehrlicher als ein
  gespeichertes „nicht geprüft“, das niemand belegen kann.
- **Aktueller Stand** eines Wunders = die veröffentlichte, nicht gelöschte
  `Recognition` mit dem jüngsten `createdAt`. Die übrigen bilden die Historie
  auf der Detailseite.

`EntityType` bekommt den Wert `recognition`, damit Vorschläge (`Suggestion`)
und Übersetzungen sie adressieren können. Neue Anerkennungen kommen wie alles
andere nur über den Vorschlags-Workflow herein.

### 3. Publish-Gate

Das Gate folgt jedem Sprung (`CLAUDE.md`, ADR 0005):

- Eine `Recognition` ist öffentlich nur, wenn sie selbst, ihr Wunder **und** die
  Quelle ihrer Citation veröffentlicht und nicht gelöscht sind.
- Der Schreibpfad lehnt eine `Recognition` ab, deren `miracleId` oder
  `citationId` nicht existiert oder gelöscht ist. Was der Lesepfad still
  überspringt, lehnt der Schreibpfad ab.
- Der Schreibpfad lehnt Koordinaten ab, die nur halb gesetzt sind, außerhalb
  von ±90/±180 liegen oder ohne `locationPrecision` kommen.

### 4. Lesen: Listen-Endpunkt

```
GET /v1/miracles
  ?locale=        Content-Locale (wie bisher)
  &q=             optional, Teilstring wie in ADR 0004
  &standing=      optional, mehrfach erlaubt; zusätzlich `unknown`
  &country=       optional, ISO 3166-1 alpha-2
  &bbox=          optional, west,south,east,north
  &hasLocation=   optional, true|false
  &limit=&offset= wie ADR 0004 (geklemmt, nie 400)
```

Antwort `MiracleListResponse` mit `items: MiracleListItem[]`, `total`, `limit`,
`offset`. Ein `MiracleListItem` enthält `id`, `label`, `snippet`, `approxDate`,
`placeName`, `latitude`, `longitude`, `locationPrecision`, `countryCode`,
`standing` (oder `null` = unbekannt) und `determination`.

Für die Karte gibt es einen eigenen, schlanken Endpunkt, weil Blättern auf
einer Karte keinen Sinn ergibt:

```
GET /v1/miracles/points?locale=&q=&standing=&country=&bbox=
```

Antwort `MiraclePointsResponse` mit `items: MiraclePoint[]` (nur Wunder mit
Koordinaten), `total` und `truncated`. Die Menge ist auf
`MIRACLE_POINTS_MAX` (1000) begrenzt; `truncated` sagt ehrlich, wenn mehr
existiert, statt still abzuschneiden. Serverseitiges Clustern gehört zum
zurückgestellten „Search cluster“.

Dazu kommt das Heiligenverzeichnis `GET /v1/saints?locale=&q=&limit=&offset=`
mit `SaintListResponse` (`id`, `label`, `snippet`, `deathYear`,
`deathYearApprox`, `miracleCount`). `miracleCount` zählt nur veröffentlichte,
nicht gelöschte Wunder — das Gate folgt auch hier dem Sprung.

Beide Listen sortieren nach dem angezeigten Namen (Fallback-Kette wie
`pickLocaleValue`), dann nach `id`. Das ist stabil und für Menschen lesbar,
und es ist weiterhin keine Relevanzsortierung.

`EntityDetailResponse` für Wunder bekommt `location` und `recognitions`
(Historie, neueste zuerst).

## Nicht Teil dieses ADR

- **Kachel-Anbieter für den Betrieb.** Die Oberfläche nutzt Leaflet (BSD-2,
  GPL-3.0-verträglich) direkt, ohne `react-leaflet`, das unter der
  Hippocratic License steht. Die Kachel-URL ist über `VITE_MAP_TILE_URL`
  einstellbar; der Standard sind die öffentlichen OpenStreetMap-Server, die
  nach ihrer Nutzungsrichtlinie nur für Entwicklung und geringe Last gedacht
  sind. Anbieter oder Selbstbetrieb ist eine eigene Entscheidung mit Kosten.
- Eine `Place`-Entität (siehe oben).
- Inhalte. Dieser ADR legt **kein** Wunder, keinen Ort und keine Entscheidung
  an.

## Folgen

- Eine Prisma-Migration mit drei Enums, vier Spalten an `Miracle` und der
  Tabelle `Recognition`. Rein additiv; bestehende Zeilen bleiben gültig.
- `packages/shared` bekommt die neuen Typen und die Anzeige-Zuordnung
  (`RECOGNITION_STANDINGS`), damit API und Web eine Definition teilen.
- Die Ortsfelder sind optionale Zusätze in `fields` eines Wunder-Vorschlags;
  `recognition` ist eine neue Payload-Art (`kind: 'recognition'`). Bestehende
  Payloads bleiben unverändert gültig, deshalb bleibt `schemaVersion` bei 1.
- Die Weboberfläche zeigt den Stand immer mit dem Hinweis, dass die Gruppe eine
  Vereinfachung ist, und verlinkt den Beleg.

## Nachtrag 2026-12-11 — Entscheidungen des Maintainers

1. **Kachel-Anbieter:** vorerst die OpenStreetMap-Server; der Anbieter für den
   Betrieb wird später geklärt.
2. **Anzeigegruppe:** Die Vierteilung bleibt, *Nihil obstat* zählt zu
   `approved`, immer mit Wortlaut und Hinweistext.
3. **Kein Pflicht-Heiliger mehr.** Das Publish-Gate
   `saint_miracle_edge_required` aus ADR 0003 entfällt: ein Wunder darf ohne
   verknüpften Heiligen veröffentlicht werden. Der Code bleibt im Typ
   `PublishGateCode` stehen, damit bestehende Clients weiter kompilieren, wird
   aber nicht mehr ausgegeben. Übersetzung und Beleg bleiben Pflicht.

**Vermerk 2026-12-11 zu Punkt 1:** Mit der Neugestaltung
([`design/2026-12-11-gestaltung-neu.md`](../design/2026-12-11-gestaltung-neu.md))
zeichnet die Karte ihre Grundkarte selbst aus Natural Earth; die
OpenStreetMap-Server werden nicht mehr benutzt. Kacheln sind nur noch optional
(`VITE_MAP_TILE_URL`), die Anbieterfrage ist für den Start damit erledigt.

## Offene Fragen an den Maintainer (beantwortet, siehe Nachtrag)

1. Ist die Vierteilung `under_examination` / `approved` / `cautioned` /
   `not_approved` als Anzeigegruppe tragfähig? Insbesondere: Gehört *Nihil
   obstat* zu `approved`, obwohl die Normen keine Übernatürlichkeit erklären?
   Vorschlag: ja, mit dem Wortlaut daneben und einem erklärenden Text in der
   Oberfläche.
2. Sollen Orte mit `locationPrecision = country` überhaupt als Marker auf der
   Karte erscheinen, oder nur in der Liste?
3. Reicht `countryCode` des heutigen Staates, oder braucht es für historische
   Ereignisse zusätzlich einen frei übersetzbaren historischen Ortsnamen? (Der
   wäre mit `placeName` bereits abgedeckt.)
