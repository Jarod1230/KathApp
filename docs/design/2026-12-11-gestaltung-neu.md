# Gestaltung, zweite Fassung — „Pergament und Tinte“

- **Status:** Umgesetzt und von Jarod am 2026-12-11 freigegeben („Klar passt“). Fotos sind seit ADR 0007 Teil der Gestaltung, siehe unten.
- **Datum:** 2026-12-11
- **Betrifft:** nur `apps/web` und `docs/`
- **Kein ADR nötig:** Contract-v1, Persistenz, Rollen und Extension Points bleiben unberührt.
- **Löst ab:** die Abschnitte „Gestaltungsrichtung“, „Grundsätze“ und „Was ausdrücklich nicht dazugehört“ in [2026-09-07-frontend-design-system.md](2026-09-07-frontend-design-system.md). Komponentenschicht, Barrierefreiheit und Prüfregeln von dort gelten weiter.

## Anlass

Jarod (Maintainer) fand die Oberfläche nach den ersten Vorschaubildern „sehr billig“ und hat das Gestaltungsthema ausdrücklich ganz neu aufgemacht. Die erste Fassung war bewusst zurückhaltend: Systemschriften, keine Bilder, kaum Fläche. Das Ergebnis war korrekt, aber gesichtslos — graue Karte ohne Kacheln, kleine Schrift, alles auf einer Ebene.

## Richtung

**Ein modernes Museum, kein Kirchenportal.** Großzügiger Weißraum, eine starke Titelschrift, ruhige Flächen, ein einziger Akzent in Blattgold. Ornament ja, aber geometrisch und sparsam: es schmückt, es behauptet nichts.

Der Einwand der ersten Fassung gegen „sakral und ornamental“ bleibt richtig, wo es um Autorität geht: Die Oberfläche zeigt keine Symbole, die eine kirchliche Billigung nahelegen. Die eigene Bildsprache ist Liniengeometrie (Rosette, Spitzbogen, Zierlinie).

**Nachtrag 2026-12-11, Fotos (ADR [0007](../decisions/0007-images.md)).** Jarod wünscht echte Fotos. Sie kommen nur aus freien Quellen (meist Wikimedia Commons), jedes mit Urheber, Lizenz und Quelle sichtbar unter dem Bild und gesammelt auf der Seite **Bildnachweise** (`/de/credits`). Ein Foto illustriert, es belegt nichts: der kirchliche Stand steht weiterhin nur in der Anerkennung mit Beleg. Darstellung: großes Titelbild in einem schmalen Passepartout mit goldener Haarlinie (`.image-frame`), Porträts in der Heiligenliste im Spitzbogen statt der Initiale, Vorschaubilder auf den Wunderkarten und in der Liste neben der Karte. Die Bilder liefert die eigene API aus, nicht Wikimedia, damit es bei „keine Anfrage an Dritte“ bleibt.

## Entscheidungen

| Thema | Entscheidung | Warum |
| --- | --- | --- |
| Schriften | **Cormorant Garamond** für Titel, **Source Serif 4** für Lesetext, **Inter** für Bedienung | Klassische Antiqua für Würde, eine gut lesbare Textschrift für lange Beschreibungen, eine neutrale Grotesk für Formulare |
| Schriftquelle | Mit der App ausgeliefert (`@fontsource-variable/*`), kein Font-CDN | Kein Aufruf bei Google o. ä., also keine IP-Adresse an Dritte |
| Farben hell | Elfenbein `#f6f1e7`, Tinte `#1f1a14`, Blattgold `#b48a2c` | Warm statt klinisch-weiß |
| Farben dunkel | Nachtblau `#0e1118`, Elfenbeinschrift, helleres Gold | Kein reines Schwarz; Gold bleibt der einzige Akzent |
| Nachtblau-Band | Startseite und Fußzeile in beiden Themes dunkel (`--color-ink`) | Gibt der Seite Tiefe und einen festen Rahmen |
| Kirchlicher Stand | Eigene Farbtokens `--color-standing-*`, immer mit Wortlabel | Farbe ist nie das einzige Signal; die Werte sind gegen 3:1 geprüft |
| Bildsprache | Eigene SVG-Ornamente (`components/Ornament.tsx`), eigene Linien-Icons | Keine Lizenzfragen, keine erfundenen Darstellungen |
| Heiligenverzeichnis | Porträt im Spitzbogen, wo ein freies Bild vorliegt, sonst die Initiale | Ursprünglich nur Initialen, weil Porträts Lizenz- oder Erfindungsfragen wären; seit ADR 0007 kommen freie Porträts mit Bildnachweis dazu |
| Karte | Eigene Grundkarte aus Natural Earth 1:50m (gemeinfrei), eingefärbt passend zum Theme | Kein Kachelserver nötig, keine Anfrage an Dritte, sieht zur App passend aus |
| Fotos | Von der eigenen API ausgeliefert (ADR 0007), Quelle meist Wikimedia Commons | Keine Anfrage an Dritte; die Lizenzangaben stehen in den Daten und unter jedem Bild |
| Kartenkacheln | Nur noch optional über `VITE_MAP_TILE_URL` | Der bisherige OSM-Standard war laut Nutzungsrichtlinie nur für Entwicklung erlaubt; die offene Frage „welcher Kachelanbieter“ entfällt damit für den Start |
| Startseite | **Die Karte im Vollbild** unter der Menüleiste, mit Suchleiste und Standfiltern oben und der Liste der Einträge im Ausschnitt links (mobil als Liste zum Aufklappen) | Jarods Vorgabe nach dem ersten Entwurf: die Karte ist das Hauptaugenmerk. Die frühere Startseite mit Hero und Erklärtexten entfällt |
| Navigation mobil | Menüknopf unter `md`, große Einträge | Die Leiste brach vorher auf zwei Zeilen um |
| Admin-Link | Aus der Hauptnavigation in die Fußzeile | Besucher brauchen ihn nicht |

## Lizenzen

- Schriften: SIL Open Font License 1.1. Sie werden als eigenständige Dateien neben dem GPL-3.0-Code ausgeliefert (Aggregat), nicht in den Code eingebaut. Die OFL erlaubt das ausdrücklich; sie verbietet nur den Einzelverkauf der Schriften.
- `world-atlas`, `topojson-client`: ISC. Die Daten selbst (Natural Earth) sind gemeinfrei; die Nennung „Kartengrundlage: Natural Earth“ steht trotzdem in der Karte und in der Fußzeile.
- Ornamente und Icons: für dieses Projekt gezeichnet, GPL-3.0 wie der Code.

## Grenzen der eingebauten Karte

Natural Earth 1:50m kennt Küsten und Staatsgrenzen, keine Straßen und Ortsnamen. Die Karte zoomt deshalb höchstens bis Stufe 8. Wer Straßenebene will, setzt einen Kachelanbieter; die Kacheln liegen dann über der Grundkarte.

## Nachtrag 2026-12-12 — Stufen von „Anerkannt“ (ADR 0011)

Der Filter „Anerkannt“ öffnet sich zu einer Kapsel mit den drei Stufen, jede
mit eigenem Linienzeichen (`components/ApprovalLevelIcon.tsx`): Strahlenstern
für Selig-/Heiligsprechung, gekreuzte Schlüssel für Papst / Vatikan, Mitra für
„nur Bischof“. Auf der Karte tragen Heiligsprechungswunder einen Goldrand, nur
bischöflich anerkannte erscheinen als hohler Ring; eine Legende erklärt das.
Wie beim Stand gilt: das Zeichen steht nie allein, immer mit Wort.

## Entschiedene Punkte

- **Richtung** (Elfenbein/Nachtblau/Gold, Antiqua-Titel): von Jarod am
  2026-12-11 freigegeben.
- **Karte ohne Straßenebene:** reicht für den Start. Ein Kachelanbieter bleibt
  eine Idee in der [Roadmap](../roadmap.md).
- **Echte Bilder:** ja, siehe Nachtrag Fotos und ADR 0007.
