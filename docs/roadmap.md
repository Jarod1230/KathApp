# Roadmap — KathApp

Prioritäten setzt der Maintainer (Jarod). Die Liste zeigt die Richtung, keinen
Terminplan. Stand: 12.12.2026.

## Fertig

| Was | Wo festgehalten |
| --- | --- |
| Monorepo, CI mit sechs Prüfungen und Image-Smoke-Test | [`development.md`](development.md) |
| Datenmodell Contract-v1 und öffentliche Lesepfade unter `/v1/` | [ADR 0002](decisions/0002-contract-v1.md) |
| Dev-Login, Rollen, Vorschlagsweg mit Publish-Gates | [ADR 0003](decisions/0003-dev-jwt-login.md) |
| Suche über alle Sprachen mit Blättern | [ADR 0004](decisions/0004-search-pagination.md) |
| OpenAPI als eingecheckte, geprüfte Datei | [`openapi.json`](openapi.json) |
| Ort und kirchlicher Stand, Karte, Wunderliste, Heiligenverzeichnis | [ADR 0006](decisions/0006-miracle-location-and-recognition.md) |
| Gestaltung „Pergament und Tinte“, Karte als Startseite | [`design/2026-12-11-gestaltung-neu.md`](design/2026-12-11-gestaltung-neu.md) |
| Fotos mit Bildnachweis | [ADR 0007](decisions/0007-images.md) |
| Echte Inhalte über den kuratierten Import, Stand aus Sicht des Vatikans | [ADR 0008](decisions/0008-curated-import.md) |
| Quellenseiten mit Rückverweisen | [ADR 0009](decisions/0009-source-usage.md) |
| Produktions-Image, Server-Vorlage, Impressum und Datenschutz | [ADR 0010](decisions/0010-production-deployment.md), [`deployment.md`](deployment.md) |
| „Anerkannt“ in drei Stufen | [ADR 0011](decisions/0011-approval-level.md) |

## Als Nächstes

1. **Livegang unter kath.club.** Technisch vorbereitet; es fehlen Angaben und
   Schritte, die nur der Maintainer erledigen kann: Hoster endgültig wählen und
   bestellen, Domain registrieren, echte Angaben für das Impressum,
   Auftragsverarbeitungsvertrag. Checkliste: [`deployment.md`](deployment.md).
2. **Kirchlichen Stand verständlicher erklären.** Besucher sollen ohne
   Vorwissen verstehen, was „anerkannt“, „mit Vorbehalt“ und die drei Stufen
   bedeuten (in Arbeit).
3. **Inhalte weiter ausbauen.** Nur mit Beleg des Heiligen Stuhls. Bekannte
   Lücken: Akita und Rue du Bac (keine Vatikan-Quelle gefunden), einige
   Heilungen und Orte ohne freies Foto.
4. **Auffindbarkeit in Suchmaschinen.** Die App ist eine Single-Page-App; jede
   Wunder- und Heiligenseite braucht einen eigenen Titel, eine Beschreibung und
   einen Eintrag in einer Sitemap, damit sie über Suchmaschinen gefunden wird.
   Ohne Dienste Dritter lösbar.

## Danach

- **Echte Anmeldung** (OAuth/OIDC) statt des Dev-Logins — Voraussetzung, damit
  Mitwirken öffentlich eingeschaltet werden kann ([ADR 0003](decisions/0003-dev-jwt-login.md))
- **Kurationsoberfläche fertigstellen.** Die Prüfliste für Vorschläge steht;
  Listen- und Bearbeitungsseiten im Adminbereich sind Platzhalter, bis
  entschieden ist, was sie tun sollen
- **Verweise im Graphen in der Datenbank absichern** — Entscheidung offen,
  [ADR 0005](decisions/0005-graph-referential-integrity.md)
- **Englische Inhalte vervollständigen**, wo Quellen es hergeben

## Ideen

Gesammelt aus den Entwürfen und ADRs. Nichts davon ist beschlossen; vor der
Umsetzung entscheidet der Maintainer, bei Bedarf mit ADR.

- **Zeitleiste:** Wunder nach Jahrhundert filtern oder als Zeitstrahl neben der
  Karte zeigen
- **Gedenktage der Heiligen** im Heiligenverzeichnis; das Feld `feastNote`
  existiert bereits (ein ganzer liturgischer Kalender ist ein eigenes Thema)
- **Teilbare Kartenansicht:** Ausschnitt und Filter in der Adresse, damit ein
  Link genau diese Ansicht öffnet
- **Kartenkacheln für die Straßenebene** über einen Anbieter
  (`VITE_MAP_TILE_URL`); kostet in der Regel Geld und braucht eine Zeile in der
  Datenschutzerklärung
- **Lateinische Texte und Archivquellen** als eigene Lesefläche (das
  ursprüngliche Fernziel des Projekts)
- **Grafische Ansicht der Verknüpfungen** zwischen Heiligen, Wundern und Quellen
- **Bilder in einem Objektspeicher**, sobald es so viele werden, dass sie nicht
  mehr ins Repository gehören ([ADR 0007](decisions/0007-images.md))
- **Zwischenspeicher (Redis)**, falls die Last es verlangt; die
  Compose-Datei hat dafür schon ein Profil

## Bewusst nicht

Siehe Nicht-Ziele in [`vision.md`](vision.md). Nichts davon rückt ohne ADR und
Entscheidung des Maintainers nach vorn.
