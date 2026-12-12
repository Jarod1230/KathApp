# Kuratierte Inhalte

Echte, belegte Wunder und Heilige für KathApp. Regeln und Begründung:
[ADR 0008](../../../docs/decisions/0008-curated-import.md).

| Datei | Inhalt |
| --- | --- |
| `sources.json` | Quellen: URL, Sprache, Herausgeber, Titel (de/en) |
| `saints.json` | Heilige mit Kurzbiographie und Belegen |
| `miracles.json` | Wunder mit Ort, Belegen, kirchlichen Entscheidungen und verknüpften Heiligen |

```bash
npm run check:curated -w @kathapp/api    # nur prüfen, keine Datenbank
npm run import:curated -w @kathapp/api   # in DATABASE_URL schreiben (idempotent)
```

## Beim Ergänzen

- **Heilige nur zusammen mit einem Wunder.** Im Mittelpunkt stehen Wunder und
  die Heiligen, die mit ihnen verbunden sind (Jarod, 12.12.2026). Ein Heiliger
  kommt nur in `saints.json`, wenn ein veröffentlichtes Wunder in
  `miracles.json` ihn unter `saints` verknüpft; die Prüfung lehnt ihn sonst
  ab. Märtyrer ohne Wunder und Heilige ohne Wunder-Dekret bleiben vorerst
  draußen.
- **Jede Aussage muss in einer der zitierten Quellen stehen.** Was du nicht
  belegen kannst, lässt du weg. Bevorzugt: vatican.va und press.vatican.va,
  Bistümer, die offiziellen Seiten der Wallfahrtsorte; danach katholische
  Nachrichtenagenturen.
- `determination` und `excerpt` sind **wörtliche Zitate** in der Sprache der
  Quelle. Kein Zitat zur Hand: Feld weglassen.
- Anerkennungen chronologisch eintragen; die letzte ist der aktuelle Stand und
  muss eine Quelle des Heiligen Stuhls (`*.va`) zitieren — der Stand wird aus
  Sicht des Vatikans gezeigt (ADR 0008, Nachtrag).
- `authorityLevel` (Pflicht, ADR 0011): `holy_see`, wenn Papst, Kongregation
  oder Dikasterium entschieden oder bestätigt haben, sonst `diocesan`.
  Gemeint ist, wer entschieden hat, nicht wer berichtet. Ein
  Heiligsprechungsverfahren ist immer `holy_see`.
- `explanation` (Pflicht, ADR 0012): ein bis zwei Sätze in einfacher Sprache,
  was bei diesem Schritt passiert ist, auf Deutsch und Englisch. Wer, wann,
  was entschieden — ohne Fachwörter, oder mit Erklärung („Nihil obstat“ heißt
  „es steht nichts entgegen“). Nur sagen, was Wortlaut, Zitat und die übrigen
  Felder schon belegen; nichts dazuerfinden.
- `excerptTranslation` an **jeder** Citation mit `excerpt`, dazu
  `determinationTranslation` (ADR 0012, Nachtrag): sinngemäße Übersetzung des Zitats in jede der Sprachen `de`/`en`,
  in der die Quelle **nicht** geschrieben ist (englische Quelle: nur `de`).
  Die Formel braucht eine Übersetzung nur, wenn sie nicht schon im Zitat
  steht. Übersetzen, nicht deuten.
- Ohne belegte kirchliche Entscheidung: keine `recognitions` — die Seite
  zeigt dann „unbekannt“.
- Koordinaten: derzeit aus GeoNames (über das npm-Paket `cities.json`,
  CC BY 4.0). Steht der Ort dort nicht, die Koordinaten des Nachbarorts mit
  `precision: "region"` nehmen und das in `locationNote` sagen.
- Schlüssel (`key`) nie ändern: daraus wird die Datenbank-ID
  `cur_<art>_<key>`, auf die auch der Bilder-Import zeigt.
