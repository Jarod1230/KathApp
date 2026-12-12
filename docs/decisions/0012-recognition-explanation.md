# ADR 0012 — Kirchlicher Stand in einfacher Sprache

- **Status:** Accepted
- **Date:** 2026-12-12
- **Angenommen:** 2026-12-12 vom Maintainer. Er fand die Liste „Kirchlicher
  Stand“ schön, verstand aber bei vielen Wundern nicht, was sie aussagt
  (englische, französische und lateinische Zitate ohne Übersetzung,
  Fachbegriffe wie „Mutmaßlich übernatürliches Phänomen“, „Instanz“, „Ebene“,
  Datumsangaben wie `1862-01-18`). Nach den Projektanweisungen setzt der Agent
  selbstständig um und legt die Gestaltungsfragen gesammelt vor.
- **Relates to:** `docs/decisions/0006-miracle-location-and-recognition.md`,
  `docs/decisions/0008-curated-import.md`,
  `docs/decisions/0011-approval-level.md`
- **Ändert:** Contract-v1 additiv. Neues Feld `explanation` (`string | null`)
  in `RecognitionView`. Gespeichert wie `authority` als übersetzbares Feld
  (`Translation`, Feld `explanation`, Entität `recognition`). Keine Migration,
  nichts wird umbenannt oder entfernt.

## Kontext

Eine `Recognition` trägt bisher nur Wortlaut und Belege: `determination` und
`excerpt` sind wörtliche Zitate in der Sprache der Quelle, dazu Instanz, Ebene,
Verfahrensart und ein frei geschriebenes Datum. Das ist richtig als Beleg, aber
wer kein Englisch, Französisch, Italienisch oder Latein liest und die
kirchlichen Verfahren nicht kennt, erfährt nicht, **was passiert ist**.

Eine automatisch zusammengesetzte Satzschablone („{Instanz} hat am {Datum}
{Stand}“) reicht nicht: Ob ein Bischof eine Erscheinung anerkannt, ein Papst
sie in einem Brief erwähnt oder Vatican News nur berichtet hat, steht in keinem
Feld, sondern nur im Zitat.

## Entscheidung

1. **Jede Anerkennung bekommt eine Erklärung in einfacher Sprache**
   (`explanation`, ein bis zwei Sätze, DE und EN). Sie sagt, wer wann was
   entschieden oder geäußert hat, und übersetzt Fachformeln („Nihil obstat“
   heißt „es steht nichts entgegen“).
2. **Die Erklärung gibt nur wieder, was die Belege schon sagen.** Grundlage
   sind ausschließlich `determination`, `excerpt`, `authority`,
   `authorityLevel`, `decidedOn` und Titel des Wunders. Für die Bedeutung der
   Formeln von 2024 gelten die Normen des Dikasteriums (Teil I, Nr. 17–23,
   [vatican.va](https://www.vatican.va/roman_curia/congregations/cfaith/documents/rc_ddf_doc_20240517_norme-fenomeni-soprannaturali_en.html)).
   Das Zitat bleibt unverändert als Beleg darunter stehen.
3. **Im kuratierten Import ist das Feld Pflicht** (`validateDataset`), damit
   kein neues Wunder ohne Erklärung erscheint. Über Vorschläge kommt es als
   Übersetzung mit Feld `explanation` herein; dort bleibt es optional, und die
   Seite zeigt ohne Erklärung wie bisher nur die Belege.
4. **Darstellung auf der Wunderseite:**
   - Oben der aktuelle Stand mit einem allgemeinen Satz, wer anerkannt hat
     bzw. was der Stand bedeutet (z. B. „Vom Papst oder vom Vatikan
     anerkannt oder bestätigt.“). Die Erklärung selbst steht nur beim Schritt,
     damit derselbe Text nicht zweimal erscheint.
   - Darunter die Schritte **in zeitlicher Reihenfolge** (älteste zuerst),
     damit sie sich wie eine Geschichte lesen; der aktuelle ist markiert. Die
     API liefert weiter neueste zuerst (ADR 0006).
   - Pro Schritt: ausgeschriebenes Datum („18. Januar 1862“), Ergebnis,
     Erklärung, dann „Entschieden von“, Ebene und Art in Alltagssprache,
     zuletzt das Zitat, gekennzeichnet mit seiner Sprache („Zitat aus der
     Quelle (Englisch)“).
   - Die Formel der Entscheidung erscheint nur, wenn sie nicht ohnehin im
     Zitat steht, damit dieselben Worte nicht zweimal dastehen.

## Folgen

- `packages/shared`: `RecognitionView.explanation`.
- API: `explanation` wird wie `authority` über die Fallback-Kette aufgelöst;
  OpenAPI-Schema und `docs/openapi.json` sind angepasst.
- Kuratierte Daten: alle 47 Anerkennungen haben eine Erklärung.
- Die Wunderliste und die Karte zeigen weiter nur den Stand; die Erklärung
  gehört auf die Detailseite.
