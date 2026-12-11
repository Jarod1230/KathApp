# ADR 0009 — Rückverweise auf der Quellenseite (`citedBy`)

- **Status:** Accepted
- **Date:** 2026-12-11
- **Angenommen:** 2026-12-11 vom Maintainer. Er hatte bemängelt, dass die
  Quellenseiten leer sind: keine Beschreibung, keine Belegstellen, keine
  Verknüpfungen und kein Link zur Originalquelle.
- **Relates to:** `docs/decisions/0002-contract-v1.md`,
  `docs/decisions/0006-miracle-location-and-recognition.md`,
  `docs/decisions/0008-curated-import.md`
- **Ändert:** Ein neues, optionales Feld in `GET /v1/sources/:id`. Kein
  Schema, keine Rolle, kein bestehendes Feld.

## Kontext

Eine Quelle ist nur so viel wert wie das, was sie belegt. Die Quellenseite
zeigte bisher die Belegstellen *der Quelle selbst* (also Zitate, die eine
Quelle als Eigentümer haben). Das kommt im Datenmodell praktisch nicht vor;
der Abschnitt war deshalb immer leer. Der umgekehrte Weg — welche Wunder und
Heiligen zitieren diese Quelle, an welcher Stelle, mit welchem Wortlaut — war
über die API nicht abrufbar.

## Entscheidung

1. `EntityDetailResponse` erhält für Quellen das Feld
   `citedBy: SourceUsage[]` mit `entityType` (`saint` | `miracle`), `id`,
   `label`, `locus`, `excerpt` und `viaRecognition`.
2. Erfasst werden direkte Zitate eines Heiligen oder Wunders und die Zitate
   hinter einer kirchlichen Entscheidung (Recognition) zu einem Wunder; diese
   tragen `viaRecognition: true`. Zitate, die eine Verknüpfung (Edge) belegen,
   bleiben außen vor: sie belegen eine Beziehung, keinen Eintrag.
3. **Das Veröffentlichungstor folgt jedem Schritt:** Zitat nicht gelöscht,
   Heiliger bzw. Wunder veröffentlicht und nicht gelöscht, bei Recognitions
   zusätzlich die Recognition veröffentlicht und nicht gelöscht. Was hier
   still wegfällt, wäre sonst unveröffentlichter Inhalt auf einer öffentlichen
   Seite.
4. Sortiert wird nach dem Namen des Eintrags in der Inhaltssprache.
5. Für den kuratierten Import (ADR 0008) wird die Beschreibung einer Quelle
   (`notes`, DE und EN) Pflicht. Die Quellenseite zeigt sie als
   Beschreibung.

## Folgen

- Die Quellenseite zeigt Beschreibung, den Link zur Originalquelle und die
  Liste „Belegt in diesen Einträgen“.
- Das Feld ist additiv; bestehende Clients sind nicht betroffen.
