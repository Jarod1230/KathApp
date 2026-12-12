# ADR 0011 — Stufe der Anerkennung: Heiligsprechung, Papst/Vatikan, Bischof

- **Status:** Accepted
- **Date:** 2026-12-12
- **Angenommen:** 2026-12-12 vom Maintainer. Er wollte den Filter „Anerkannt“
  unterteilt haben: direkt durch den Vatikan per Heiligsprechung „als non plus
  ultra“, „nur“ durch einen Papst und „nur“ durch einen Bischof. Die drei
  Stufen unten hat er bestätigt.
- **Relates to:** `docs/decisions/0002-contract-v1.md`,
  `docs/decisions/0006-miracle-location-and-recognition.md`,
  `docs/decisions/0008-curated-import.md`
- **Ändert:** Contract-v1 additiv. Neues optionales Feld `authorityLevel` an
  `Recognition` (Datenbank, Vorschlag, Detailansicht), neues Feld
  `approvalLevel` in `MiracleListItem` und `MiraclePoint`, neuer
  Filterparameter `level` für `GET /v1/miracles` und `/v1/miracles/points`.
  Nichts wird umbenannt oder entfernt.

## Kontext

„Anerkannt“ fasst bisher sehr Verschiedenes zusammen: ein Wunder, das der
Papst per Dekret für eine Heiligsprechung bestätigt hat, eine Erscheinung, die
der Heilige Stuhl gebilligt hat, und eine Erscheinung, die nur ein Ortsbischof
anerkannt hat. Die Instanz steht zwar im Wortlaut (`authority`, übersetzbarer
Freitext), lässt sich daraus aber weder filtern noch verlässlich ablesen.

## Entscheidung

### 1. Wer entschieden hat: `Recognition.authorityLevel`

```prisma
enum RecognitionAuthority {
  holy_see   // Papst oder Dikasterium, auch: Bischof mit Bestätigung des Dikasteriums
  diocesan   // nur der Ortsbischof
}
```

Das Feld ist optional (`null` = nicht erfasst), damit bestehende Zeilen und
Vorschläge ohne Angabe gültig bleiben. Im kuratierten Datensatz ist es
**Pflicht**, und für ein Selig-/Heiligsprechungsverfahren muss es `holy_see`
sein; der Vorschlagsweg lehnt dort `diocesan` ab.

Festgehalten wird die **höchste Instanz, deren Entscheidung oder Bestätigung
dieser Eintrag belegt** — nicht, wer darüber berichtet. Meldet Vatican News
die Anerkennung durch einen Bischof, ist das `diocesan`.

### 2. Die Stufe einer Anerkennung: `ApprovalLevel`

Abgeleitet, nicht gespeichert (`approvalLevelOf` in `@kathapp/shared`, in SQL
gespiegelt in `directory.service.ts`):

| Stufe | Bedingung | Anzeige |
| --- | --- | --- |
| `cause_of_saints` | `standing = approved` und `track = cause_of_saints` | Selig-/Heiligsprechung |
| `holy_see` | `standing = approved`, anderes Verfahren, `authorityLevel = holy_see` | Papst / Vatikan |
| `diocesan` | `standing = approved`, anderes Verfahren, `authorityLevel = diocesan` | Nur Bischof |

Alles andere hat keine Stufe (`null`). Maßgeblich ist wie beim Stand die
aktuelle Anerkennung (ADR 0006).

Selig- und Heiligsprechung bilden eine Stufe: die Dekrete über Wunder kommen
in beiden Verfahren vom Papst, und mehrere Einträge sind Wunder einer
Seligsprechung derselben Person.

### 3. Filter

`level=` (mehrfach oder Komma-Liste) **verengt nur `approved`**: Mit
`standing=approved,under_examination&level=diocesan` kommen die nur
bischöflich anerkannten und alle in Prüfung befindlichen Wunder. Ohne
`standing` wählt `level` die anerkannten Wunder dieser Stufen. Unbekannte
Werte werden wie bei `standing` verworfen, nie 400.

Die Oberfläche öffnet den Filterchip „Anerkannt“, sobald er gewählt ist, zu
einer zusammenhängenden Kapsel mit den drei Stufen (höchste zuerst), jede mit
eigenem Zeichen: Strahlenstern (Selig-/Heiligsprechung, Blattgold), gekreuzte
Schlüssel (Papst / Vatikan, Grün), Mitra (Bischof, gedämpftes Grün). Auf der
Karte hat ein Heiligsprechungswunder einen Goldrand, ein nur bischöflich
anerkanntes einen hohlen Ring; eine Legende erklärt das, solange „Anerkannt“
gewählt ist. Am Stand steht die Stufe mit Zeichen („Anerkannt · Papst /
Vatikan“).

## Einordnung des Bestands (2026-12-12)

- `diocesan`: alle ersten, bischöflichen Entscheidungen der klassischen
  Erscheinungsorte; Kibeho (nur Bischof von Gikongoro), Pontmain (aktueller
  Beleg ist ein Bericht von Vatican News über die Anerkennung durch den
  Bischof), die 70. Heilung von Lourdes (Bistum Beauvais) und die erste
  Erklärung von Legnica.
- `holy_see`: alles mit Papst, Kongregation oder Dikasterium als Instanz, auch
  die Nihil-obstat-Fälle nach den Normen von 2024, in denen der Bischof mit
  Bestätigung des Dikasteriums entschieden hat; die Eucharistie-Wunder von
  Lanciano und Bolsena (päpstliche Würdigung, keine förmliche Entscheidung);
  Legnica 2016 (Bischof „gemäß den Empfehlungen des Apostolischen Stuhls“).

Zweifelsfall: Legnica. Der Heilige Stuhl hat geprüft und Empfehlungen
gegeben, die Erklärung selbst gab der Bischof. Wer anders entscheidet, ändert
`authorityLevel` in `apps/api/curated/miracles.json`.
