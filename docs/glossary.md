# Glossary — KathApp (Contract-v1)

Felder und Begriffe des Datenmodells, dazu die Wörter, die die Oberfläche
dafür benutzt. Das Glossar beschreibt **Formen, keine Inhalte**: Beispiele sind
Platzhalter, keine Heiligen oder Wunder. Die echten Inhalte stehen in
[`apps/api/curated/`](../apps/api/curated/README.md).

## Saint

Person node. Display identity via **Translation** (`name`, `shortBio`).

| Field | Notes |
| --- | --- |
| `id` | Stable id |
| `status` | `draft` \| `published` |
| `slug?` | Optional URL key (not a display name) |
| `feastNote?` | Non-localized feast note |
| `deathYear?` | Calendar year if known |
| `deathYearApprox?` | Approx flag for `deathYear` |
| `deletedAt`, `createdAt`, `updatedAt` | Soft delete + timestamps |

## Miracle

Event node. Narrative via **Translation** (`title`, `summary`, `placeName`). Linked to Saints via `saint_miracle` **Edge**.

| Field | Notes |
| --- | --- |
| `id` | Stable id |
| `status` | `draft` \| `published` — publication in *this app*, never the Church's judgement |
| `approxDate?` | Free-form approximate date string |
| `latitude?`, `longitude?` | WGS 84, both or neither (ADR 0006) |
| `locationPrecision?` | `exact` \| `locality` \| `region` \| `country`; required with coordinates |
| `countryCode?` | ISO 3166-1 alpha-2 of the present-day state |
| `deletedAt`, `createdAt`, `updatedAt` | Soft delete + timestamps |

## Recognition

One ecclesiastical proceeding or decision about a Miracle (ADR 0006). Always
backed by a **Citation**. The deciding authority is translatable (`authority`).

| Field | Notes |
| --- | --- |
| `miracleId` | The miracle it concerns |
| `track` | `alleged_phenomenon` \| `cause_of_saints` \| `other` |
| `standing` | Display group: `under_examination` \| `approved` \| `cautioned` \| `not_approved` |
| `authorityLevel?` | `holy_see` (pope or dicastery decided or confirmed) \| `diocesan` (only the local bishop). Required in the curated dataset (ADR 0011) |
| `determination?` | The decision formula verbatim from the source |
| `decidedOn?` | Free-form date |
| `citationId` | Required provenance |
| `status`, `deletedAt`, timestamps | As on every entity |

**Kirchlicher Stand** (UI: „Kirchlicher Stand“): the newest published
Recognition whose citation and source are public. Without one, the standing is
*unknown* — the app never stores or shows "not examined" as a fact. In the
curated dataset the current standing must cite a source of the Holy See
(`*.va`, ADR 0008); earlier diocesan decisions stay visible as history.

**Wörter in der Oberfläche** (Schlüssel in `apps/web/src/i18n.ts`):

| Wert | Deutsch | English |
| --- | --- | --- |
| `approved` | Anerkannt | Approved |
| `under_examination` | In Prüfung | Under examination |
| `cautioned` | Mit Vorbehalt | With reservations |
| `not_approved` | Nicht anerkannt | Not approved |
| *(keine Recognition)* | Stand unbekannt | Standing unknown |

**Anerkennungsstufe** (`ApprovalLevel`, nur bei `approved`): derived by
`approvalLevelOf` in `packages/shared` — `cause_of_saints` whenever the track is
a cause of saints, otherwise the `authorityLevel`.

| Stufe | Deutsch | Bedeutung |
| --- | --- | --- |
| `cause_of_saints` | Selig-/Heiligsprechung | Vom Papst als Wunder für eine Selig- oder Heiligsprechung bestätigt |
| `holy_see` | Papst / Vatikan | Vom Papst oder vom Heiligen Stuhl anerkannt oder bestätigt |
| `diocesan` | Nur Bischof | Vom Ortsbischof anerkannt, ohne eigene Bestätigung durch den Vatikan |

## Source

Bibliographic / archival source. Title and notes via **Translation** (`title`, `notes`).

| Field | Notes |
| --- | --- |
| `id` | Stable id |
| `status` | `draft` \| `published` |
| `language` | Source language code |
| `author?` | Author / corporate author |
| `year?` | Publication / manuscript year |
| `shelfmark?` | Shelfmark / call number |
| `url?` | External URL |
| `deletedAt`, `createdAt`, `updatedAt` | Soft delete + timestamps |

## Citation

Concrete pointer into a **Source**. Latin excerpt is separate from locale excerpt.

| Field | Notes |
| --- | --- |
| `id` | Stable id |
| `sourceId` | Required Source link |
| `locus` | Page, folio, section, fragment |
| `excerpt?` | Locale-facing excerpt |
| `excerptLatin?` | Latin excerpt (separate) |
| `entityType?`, `entityId?` | Optional polymorphic link |
| `deletedAt`, `createdAt`, `updatedAt` | Soft delete + timestamps |

## Edge

Typed relationship. `fromId` / `toId` follow type-name order (left → right).

| Field | Notes |
| --- | --- |
| `id` | Stable id |
| `type` | `saint_miracle` \| `miracle_source` \| `saint_source` |
| `fromId`, `toId` | Entity ids per type convention |
| `citationId?` | Optional supporting Citation |
| `note?` | Curator note |
| `deletedAt`, `createdAt`, `updatedAt` | Soft delete + timestamps |

## Translation

Localized field for a target entity and content locale (independent of UI locale).

| Field | Notes |
| --- | --- |
| `entityType`, `entityId` | Target entity |
| `locale` | Content locale |
| `field` | e.g. `name`, `shortBio`, `title`, `summary`, `placeName`, `notes`, `authority`, `alt`, `caption` |
| `value` | Localized string |
| Unique | `(entityType, entityId, locale, field)` |

## Image

Photo of a Saint or Miracle (ADR 0007). Alt text and caption via
**Translation** (`alt`, `caption`). The API serves the bytes itself
(`ImageFile`, sizes `thumb` and `large`), only while the image and its subject
are published.

| Field | Notes |
| --- | --- |
| `subjectType`, `subjectId` | `saint` \| `miracle` and its id |
| `position` | `0` is the title image |
| `sourceUrl` | File page at the source (usually Wikimedia Commons) |
| `commonsFile?` | `File:…` name on Commons |
| `creator?` | Required for licenses that demand attribution |
| `license` | Public domain, CC0, CC BY or CC BY-SA only |
| `status`, `deletedAt`, timestamps | As on every entity |

## Suggestion

Proposed change awaiting review.

| Field | Notes |
| --- | --- |
| `schemaVersion` | Payload evolution |
| `payload` | JSON proposal body |
| `status` | `submitted` \| `in_review` \| `accepted` \| `rejected` |
| `entityType`, `entityId?` | Polymorphic target |

## Roles (auth)

- `viewer` — public read
- `contributor` — submit suggestions
- `reviewer` — review suggestions
- `admin` — full curation / admin surfaces

## Publish-Gates

Before setting `status` to `published`:

1. **Translation DE|EN** for required fields of that entity
   - Saint: `name` (and `shortBio` when used)
   - Miracle: `title` (and `summary` when used)
   - Source: `title` (and `notes` when used)
2. **Citation** where a claim requires sourcing (Miracle claims; Source-backed assertions)
3. **Edge endpoints** must exist, not be soft-deleted and be of the kind the edge type
   expects (`EDGE_ENDPOINT_KINDS`, ADR 0005)

A miracle no longer needs a linked saint (ADR 0006). The gate code
`saint_miracle_edge_required` still exists in `packages/shared` for
compatibility with Contract-v1 but is no longer raised for that reason.

## Weitere Begriffe

| Begriff | Bedeutung |
| --- | --- |
| Kuratierter Import | Von Hand geprüfter, eingecheckter Datensatz in `apps/api/curated/`, den `import:curated` in die Datenbank schreibt (ADR 0008) |
| Kuratierte Kennung | `cur_<art>_<key>`, stabile ID aus dem Schlüssel im Datensatz; Bilder hängen an denselben Schlüsseln |
| Bildnachweise | Seite `/credits`: Urheber, Lizenz und Quelle jedes Fotos |
| Content-Locale | Sprache der Inhalte, getrennt von der Sprache der Oberfläche in der Adresse |
| Maintainer | Jarod; entscheidet über Inhalte, Gestaltung und Prioritäten |
