# KathApp — Dokumentation

Einstiegspunkt in den Dokumentationsbestand. Jede Datei hat genau einen Zweck;
wenn du nicht weißt, wo etwas hingehört, ist die Antwort meistens hier.

## Verstehen

| Dokument | Inhalt |
| --- | --- |
| [`vision.md`](vision.md) | Wofür es die App gibt, ihre Grundsätze und die Nicht-Ziele |
| [`architecture.md`](architecture.md) | Monorepo, Domänenmodell, Datenfluss, Betrieb |
| [`glossary.md`](glossary.md) | Domänenbegriffe, Felder und die deutschen Bezeichnungen in der Oberfläche |
| [`roadmap.md`](roadmap.md) | Was fertig ist, was als Nächstes ansteht, und gesammelte Ideen |

## Mitarbeiten

| Dokument | Inhalt |
| --- | --- |
| [`development.md`](development.md) | Umgebung einrichten, Skripte, Endpunkte, Qualitätstore |
| [`conventions.md`](conventions.md) | Benennung, i18n-Trennung, API-Form, Inhalte, PR-Regeln |
| [`../apps/api/curated/README.md`](../apps/api/curated/README.md) | Wunder, Heilige, Quellen und Fotos ergänzen |
| [`deployment.md`](deployment.md) | Livebetrieb: Image, Einstellungen, Server, Checkliste, Anbieter |
| [`../CONTRIBUTING.md`](../CONTRIBUTING.md) | Ablauf von Branch bis Merge |

## Nachvollziehen

| Dokument | Inhalt |
| --- | --- |
| [`decisions/`](decisions/) | Architecture Decision Records — warum etwas so ist (Liste unten) |
| [`lessons-learned.md`](lessons-learned.md) | Was schiefging und was daraus folgt |
| [`design/`](design/) | Gestaltungsentwürfe und ihre Umsetzungspläne |
| [`openapi.json`](openapi.json) | Die API-Beschreibung, aus dem Code erzeugt und in der CI geprüft |

### Entscheidungen

| ADR | Worum es geht | Status |
| --- | --- | --- |
| [0001](decisions/0001-tech-stack.md) | Tech-Stack | angenommen |
| [0002](decisions/0002-contract-v1.md) | Contract-v1: Entitäten, Zustände, Rollen, API-Form — eingefroren | angenommen |
| [0003](decisions/0003-dev-jwt-login.md) | Dev-Login für die Entwicklung | angenommen |
| [0004](decisions/0004-search-pagination.md) | Suche: Treffer in jeder Sprache, Blättern | angenommen |
| [0005](decisions/0005-graph-referential-integrity.md) | Verweise im Graphen auch in der Datenbank absichern | **offen** |
| [0006](decisions/0006-miracle-location-and-recognition.md) | Ort und kirchlicher Stand eines Wunders, Karte, Heiligenverzeichnis | angenommen |
| [0007](decisions/0007-images.md) | Fotos mit Urheber und Lizenz | angenommen |
| [0008](decisions/0008-curated-import.md) | Kuratierter Import echter Inhalte; Stand aus Sicht des Vatikans | angenommen |
| [0009](decisions/0009-source-usage.md) | Quellenseite zeigt, was sie belegt (`citedBy`) | angenommen |
| [0010](decisions/0010-production-deployment.md) | Betrieb: ein Container, eine Adresse | angenommen |
| [0011](decisions/0011-approval-level.md) | „Anerkannt“ in drei Stufen | angenommen |

Die nächste freie Nummer ist die nächste ganze Zahl nach der höchsten in
`decisions/`. Laufen zwei Arbeiten parallel, vorher abstimmen, wer welche
Nummer nimmt.

## Wohin schreibe ich was?

- **„Wir haben uns für X statt Y entschieden."** → neuer ADR in `decisions/`.
  Auch bei kleinen Entscheidungen. ADRs werden nicht nachträglich umgeschrieben,
  sondern durch neuere abgelöst oder mit einem Nachtrag versehen. Entscheidet
  der Maintainer etwas im Gespräch, steht im ADR, was er gesagt hat und wann.
- **„Das hat mich zwei Stunden gekostet, weil …"** → `lessons-learned.md`.
  Auch und gerade, wenn es beim Schreiben trivial wirkt.
- **„So soll die Oberfläche aussehen."** → `design/`, mit Begründung und den
  verworfenen Alternativen.
- **„So heißt das bei uns."** → `glossary.md`.
- **„Das machen wir bewusst nicht."** → Nicht-Ziele in `vision.md`.
- **„Das wäre später schön."** → Ideen in `roadmap.md`.
- **„Dieses Wunder fehlt noch."** → `apps/api/curated/`, mit Beleg.

## Wo dieses Projekt am leisesten kaputtgeht

Stellen, an denen ein Fehler keine Exception erzeugt, sondern eine Seite, auf
der etwas fehlt oder etwas steht, das dort nicht stehen dürfte:

1. **Das Publish-Gate.** Es muss jedem Sprung folgen, nicht nur der angefragten
   Entität. Ein vergessener Filter an einer Citation-Quelle liefert
   unveröffentlichte Daten aus, ohne dass etwas bricht.
2. **Erfundene Domänenfakten.** Ein Platzhalter, der wie kuratiertes Wissen
   aussieht, ist von echtem Wissen später nicht mehr zu unterscheiden.
3. **Der kirchliche Stand.** Ein Wunder ohne Beleg des Heiligen Stuhls, oder
   mit falscher Stufe, sieht auf der Seite genauso seriös aus wie ein richtig
   eingeordnetes. `npm run check:curated` prüft, dass beides angegeben
   ist; ob es stimmt, sieht nur, wer den Datensatz im Pull Request liest.
4. **Anfragen an Dritte.** Eine neue Abhängigkeit, die eine Schrift oder ein
   Skript von einem CDN nachlädt, funktioniert auf den ersten Blick einwandfrei
   — und verstößt gegen die Datenschutzerklärung. Die Content-Security-Policy
   und der Smoke-Test fangen das ab; abschalten ist keine Lösung.

Die ersten beiden stehen als harte Regel in [`../CLAUDE.md`](../CLAUDE.md) und
werden in der PR-Vorlage abgefragt.
