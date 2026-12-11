# ADR 0007 — Bilder an Heiligen und Wundern

- **Status:** Accepted
- **Date:** 2026-12-11
- **Angenommen:** 2026-12-11 vom Maintainer, der echte Fotos ausdrücklich
  angefordert hat („Doch mit Fotos“), frei lizenziert und mit sichtbarer
  Quelle, Urheber und Lizenz. Offene Designfragen werden wie vereinbart
  gesammelt am Ende vorgelegt.
- **Relates to:** `docs/decisions/0002-contract-v1.md`,
  `docs/decisions/0005-graph-referential-integrity.md`,
  `docs/decisions/0006-miracle-location-and-recognition.md`
- **Ändert:** Contract-v1 additiv (neue Entität `Image`, neuer `EntityType`
  `image`, neue optionale Felder an Detail- und Listenantworten, zwei neue
  Endpunkte). Nichts wird umbenannt oder entfernt.

## Kontext

Die Oberfläche zeigt bisher keine Fotos. Gewünscht sind echte Bilder zu
Heiligen und Wundern, **ausschließlich gemeinfrei oder frei lizenziert**, mit
Urheber, Lizenz und Quelle für jeden sichtbar.

Drei Randbedingungen bestimmen das Modell:

1. **Lizenzpflichten sind Teil der Daten.** CC BY und CC BY-SA verlangen die
   Nennung des Urhebers, der Lizenz mit Link und der Quelle. Ein Bild ohne
   diese Angaben darf nicht angezeigt werden. Das ist dieselbe Regel wie beim
   Anerkennungsstatus: keine Angabe ohne Beleg.
2. **Die Weboberfläche fragt keine fremden Server an.** Schriften und
   Grundkarte werden selbst ausgeliefert (Gestaltungsdoku vom 2026-12-11).
   Bilder direkt von `upload.wikimedia.org` einzubinden würde jedem Besucher
   die IP-Adresse an einen Dritten weitergeben.
3. **Das Publish-Gate folgt jedem Sprung** (`CLAUDE.md`). Ein Bild eines
   unveröffentlichten Heiligen darf weder in einer Liste noch als Datei
   abrufbar sein.

## Entscheidung

### 1. Entität `Image`

```prisma
model Image {
  id          String        @id @default(cuid())
  status      PublishStatus @default(draft)
  /// saint | miracle. Polymorph wie Citation; die Anwendung prüft das Ziel.
  subjectType EntityType
  subjectId   String
  /// 0 = Titelbild, danach Reihenfolge der Galerie.
  position    Int           @default(0)
  /// Dateiseite der Quelle, z. B. https://commons.wikimedia.org/wiki/File:…
  sourceUrl   String
  /// Dateiname bei Wikimedia Commons ("File:…"), falls von dort.
  commonsFile String?
  /// Urheber als Klartext, wie die Quelle ihn nennt.
  creator     String?
  /// Lizenzcode, siehe unten. Nur freie Lizenzen.
  license     String
  createdAt   DateTime      @default(now())
  updatedAt   DateTime      @updatedAt
  deletedAt   DateTime?
  files       ImageFile[]
}

enum ImageVariant { thumb large }

model ImageFile {
  imageId  String
  variant  ImageVariant
  mimeType String
  width    Int
  height   Int
  byteSize Int
  sha256   String
  data     Bytes
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  @@id([imageId, variant])
}
```

Alternativtext (`alt`) und Bildunterschrift (`caption`) sind übersetzbar und
laufen über `Translation` (`entityType = image`).

`ImageFile` ist kein Domänenobjekt, sondern der Inhalt eines `Image`: es hat
kein eigenes `status` und kein `deletedAt` (wohl aber `updatedAt`). Gelöscht oder zurückgezogen wird
das `Image`.

### 2. Lizenzen

Erlaubt sind nur Lizenzen, die eine öffentliche Nutzung ohne weitere
Rückfrage erlauben:

| Code | Bedeutung | Urheber Pflicht |
| --- | --- | --- |
| `PD` | gemeinfrei | nein (wird angezeigt, wenn bekannt) |
| `CC0-1.0` | Creative Commons Zero | nein |
| `CC-BY-<v>` | CC BY, Version 2.0, 2.5, 3.0 oder 4.0 | ja |
| `CC-BY-SA-<v>` | CC BY-SA, dieselben Versionen | ja |

Portierte Fassungen werden mit Länderkürzel angehängt (`CC-BY-SA-3.0-DE`).
**Abgelehnt** werden NC, ND, „Fair use“, GFDL-only und alles Unbekannte.
Die Prüfung und die Ableitung von Anzeigename und Lizenz-URL stehen in
`packages/shared` (`parseImageLicense`), damit API, Import und Oberfläche
dieselbe Regel nutzen.

### 3. Selbst ausgeliefert, in der Datenbank

Die Bilddateien liegen in der Datenbank (`ImageFile.data`) in zwei
Größen: `thumb` (höchstens 480 px) und `large` (höchstens 1280 px). Die API
liefert sie aus:

```
GET /v1/images/:id/thumb
GET /v1/images/:id/large
```

Gründe:

- Keine Anfrage der Besucher an Dritte (Randbedingung 2).
- Das Publish-Gate gilt auch für die Datei: die API liefert sie nur, wenn
  Bild **und** Ziel (Heiliger bzw. Wunder) veröffentlicht und nicht gelöscht
  sind. Ein statisches Verzeichnis könnte das nicht.
- Die Datenbank ist der einzige dauerhafte Speicher, den der Betrieb heute
  sicher hat. Bei einigen Dutzend Bildern à 100–300 KB ist das unkritisch.

Größere Mengen gehören später in einen Objektspeicher. Dann ändert sich nur,
wo `ImageFile` seine Bytes hält, nicht die Endpunkte.

Antwort-Header: `Content-Type` aus der gespeicherten, geprüften Art (nur
`image/jpeg`, `image/png`, `image/webp`; nie SVG, weil SVG Skripte enthalten
kann), `ETag` = SHA-256, `Cache-Control: public, max-age=86400`,
`Cross-Origin-Resource-Policy: cross-origin`, damit die Weboberfläche auf
einer anderen Origin die Bilder einbinden darf.

### 4. Lesen

`ImageView` enthält `id`, `position`, `alt`, `caption`, `creator`, `license`,
`sourceUrl`, `width`, `height`, `src`, `thumbSrc`, `thumbWidth`,
`thumbHeight`. `src` und `thumbSrc` sind Pfade relativ zur API.

- `EntityDetailResponse` bekommt für Heilige und Wunder `images` (nach
  `position`).
- `MiracleListItem`, `MiraclePoint` und `SaintListItem` bekommen `image`
  (Titelbild oder `null`).
- `GET /v1/images?locale=&limit=&offset=` listet alle veröffentlichten Bilder
  mit Ziel für die Seite **Bildnachweise**.

Ein Bild ist öffentlich nur, wenn es selbst veröffentlicht und nicht gelöscht
ist, sein Ziel veröffentlicht und nicht gelöscht ist und beide Dateigrößen
vorliegen.

### 5. Schreiben: nur über den kuratierten Import

Bilder kommen vorerst **nur** über einen kuratierten Import herein
(`npm run import:images`), nicht über den Vorschlags-Workflow. Hochladen durch
Mitwirkende bräuchte Dateiprüfung, Speicherlimits und eine eigene
Review-Ansicht; das ist ein eigener ADR.

Ablauf:

1. `apps/api/curated/images.json` nennt je Bild Ziel (`subject.type`,
   `subject.key`), `position`, Commons-Dateinamen und Alt-Text/Unterschrift.
2. `npm run images:fetch -w @kathapp/api` holt bei Wikimedia Commons Urheber,
   Lizenz und Dateiseite, prüft die Lizenz und lädt beide Größen nach
   `apps/api/curated/media/`. Diese Angaben werden in die JSON-Datei
   geschrieben und im PR geprüft. Eine Lizenz außerhalb der Liste bricht ab.
3. `npm run import:images -w @kathapp/api` schreibt Bilder, Dateien und
   Übersetzungen in die Datenbank. Der Import braucht kein Netz.

Der Schreibpfad lehnt ab, was der Lesepfad still überspringen würde: ein Ziel,
das nicht existiert oder gelöscht ist; eine Lizenz außerhalb der Liste; eine
BY-Lizenz ohne Urheber; einen fehlenden deutschen Alt-Text; eine fehlende oder
nicht passende Datei. Die Ziel-ID folgt der Schlüsselregel des kuratierten
Imports (`cur_<typ>_<schlüssel>`).

## Nicht Teil dieses ADR

- Hochladen durch Mitwirkende (siehe oben).
- Bildrechte jenseits des Urheberrechts (Persönlichkeitsrechte abgebildeter
  Personen). Commons markiert solche Einschränkungen; der Abruf gibt sie als
  Warnung aus, die Entscheidung trifft der Reviewer.
- Die Auswahl der Bilder. Welche Datei ein Wunder zeigt, ist eine
  redaktionelle Entscheidung im jeweiligen PR.

## Folgen

- Eine Prisma-Migration: Enum `ImageVariant`, Wert `image` in `EntityType`,
  Tabellen `Image` und `ImageFile`, CHECK auf `subjectType`.
- `packages/shared` bekommt `ImageView`, die Lizenzregel und die neuen Felder.
- Die Weboberfläche zeigt unter jedem großen Bild Urheber, Lizenz (verlinkt)
  und Quelle, und verlinkt im Fuß die Seite **Bildnachweise** mit allen
  Angaben. Vorschaubilder in Listen tragen die Angaben im Tooltip.
