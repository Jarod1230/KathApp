/**
 * Contract-v1 shared types for KathApp.
 * Do not invent domain facts; these are structural DTOs only.
 */

export type Role = 'viewer' | 'contributor' | 'reviewer' | 'admin';

export type UiLocale = 'de' | 'en';

/** Content locale is independent of UI locale. */
export type ContentLocale = string;

export type EntityType =
  | 'saint'
  | 'miracle'
  | 'source'
  | 'citation'
  | 'edge'
  | 'translation'
  | 'suggestion'
  | 'recognition'
  | 'image';

/** Publish lifecycle for Saint, Miracle, Source (Contract-v1). */
export type PublishStatus = 'draft' | 'published';

/**
 * Typed graph edges (Contract-v1).
 * Convention: fromId is the left entity in the type name, toId the right
 * (e.g. saint_miracle → fromId=Saint, toId=Miracle).
 */
export type EdgeType =
  | 'saint_miracle'
  | 'miracle_source'
  | 'saint_source';

export type SuggestionStatus =
  | 'submitted'
  | 'in_review'
  | 'accepted'
  | 'rejected';

/** Public browseable entity kinds for search + detail. */
export type PublicEntityKind = 'saint' | 'miracle' | 'source';

export interface Timestamps {
  createdAt: string; // ISO-8601
  updatedAt: string; // ISO-8601
  deletedAt?: string | null;
}

/** Canonical name / shortBio via Translation (fields: name, shortBio). */
export interface Saint extends Timestamps {
  id: string;
  status: PublishStatus;
  /** Optional URL-friendly key; not a display name. */
  slug?: string | null;
  feastNote?: string | null;
  deathYear?: number | null;
  deathYearApprox?: boolean | null;
}

/** Title / summary / placeName via Translation (fields: title, summary, placeName). */
export interface Miracle extends Timestamps {
  id: string;
  status: PublishStatus;
  approxDate?: string | null;
  /** WGS 84, ADR 0006. Both or neither. */
  latitude?: number | null;
  longitude?: number | null;
  locationPrecision?: LocationPrecision | null;
  /** ISO 3166-1 alpha-2 of the present-day state. */
  countryCode?: string | null;
}

/** Title / notes via Translation (fields: title, notes). */
export interface Source extends Timestamps {
  id: string;
  status: PublishStatus;
  language: string;
  author?: string | null;
  year?: number | null;
  shelfmark?: string | null;
  url?: string | null;
}

export interface Citation extends Timestamps {
  id: string;
  sourceId: string;
  /** Page, folio, section, or other locus within the Source. */
  locus: string;
  /** Locale-facing excerpt (not Latin). */
  excerpt?: string | null;
  /** Latin excerpt, separate from locale excerpt. */
  excerptLatin?: string | null;
  /** Optional polymorphic link to a cited entity. */
  entityType?: EntityType | null;
  entityId?: string | null;
}

export interface Edge extends Timestamps {
  id: string;
  type: EdgeType;
  fromId: string;
  toId: string;
  citationId?: string | null;
  note?: string | null;
}

export interface Translation extends Timestamps {
  id: string;
  entityType: EntityType;
  entityId: string;
  locale: ContentLocale;
  field: string;
  value: string;
}

export interface Suggestion extends Timestamps {
  id: string;
  entityType: EntityType;
  entityId?: string | null;
  status: SuggestionStatus;
  schemaVersion: number;
  payload: Record<string, unknown>;
  submittedByUserId: string;
  reviewedByUserId?: string | null;
  reviewNote?: string | null;
}

/** Search hit for GET /v1/search (public, published only). */
export interface SearchHit {
  entityType: PublicEntityKind;
  id: string;
  /** Localized label (name/title) for the requested content locale. */
  label: string;
  /** Optional short bio / summary snippet. */
  snippet?: string | null;
}

export interface SearchResponse {
  q: string;
  locale: ContentLocale;
  type?: PublicEntityKind | null;
  items: SearchHit[];
  /**
   * All published entities matching the query, independent of limit/offset.
   * See ADR 0004.
   */
  total: number;
  /** The limit the server actually applied, after clamping. */
  limit: number;
  /** The offset the server actually applied, after clamping. */
  offset: number;
}

/** Search paging bounds (ADR 0004). */
export const SEARCH_DEFAULT_LIMIT = 20;
export const SEARCH_MAX_LIMIT = 100;

/** Citation payload on entity detail (includes optional source chip data). */
export interface CitationView extends Citation {
  source?: Pick<
    Source,
    'id' | 'language' | 'author' | 'year' | 'shelfmark' | 'url' | 'status'
  > | null;
  sourceTitle?: string | null;
  /**
   * ADR 0012 (Nachtrag): the excerpt translated into the requested content
   * locale, meaning rather than word for word. Only in that exact locale,
   * never through the fallback chain, so a quote is never "translated" into
   * the language it is already in. Absent or null when there is none.
   */
  excerptTranslation?: string | null;
}

/** Edge as chip data for entity detail relations slot. */
export interface EdgeChip {
  id: string;
  type: EdgeType;
  relatedEntityType: PublicEntityKind;
  relatedId: string;
  label: string;
  citationId?: string | null;
  note?: string | null;
}

/** Resolved translation field for a single locale (after fallback). */
export interface ResolvedTranslationField {
  field: string;
  value: string;
  locale: ContentLocale;
}

/** GET /v1/{saints|miracles|sources}/:id response. */
export interface EntityDetailResponse {
  entityType: PublicEntityKind;
  id: string;
  locale: ContentLocale;
  status: PublishStatus;
  label: string;
  body?: string | null;
  saint?: Omit<Saint, keyof Timestamps> & Timestamps;
  miracle?: Omit<Miracle, keyof Timestamps> & Timestamps;
  source?: Omit<Source, keyof Timestamps> & Timestamps;
  translations: ResolvedTranslationField[];
  citations: CitationView[];
  edges: EdgeChip[];
  /** Miracles only (ADR 0006). Null when no coordinates are recorded. */
  location?: MiracleLocation | null;
  /** Miracles only: localized place name, via the fallback chain. */
  placeName?: string | null;
  /** Miracles only: published recognitions, newest first. */
  recognitions?: RecognitionView[];
  /** Saints and miracles (ADR 0007): published images, by position. */
  images?: ImageView[];
  /** Sources only (ADR 0009): where published entries cite this source. */
  citedBy?: SourceUsage[];
}

/**
 * ADR 0009: one place where a published saint or miracle cites a source,
 * either directly or through a published recognition of the miracle.
 */
export interface SourceUsage {
  entityType: 'saint' | 'miracle';
  id: string;
  label: string;
  locus: string;
  excerpt: string | null;
  /** True when the citation backs an ecclesiastical decision (recognition). */
  viaRecognition: boolean;
  /** The excerpt translated into the requested locale (ADR 0012, Nachtrag). */
  excerptTranslation?: string | null;
}

export const PUBLISH_STATUSES: readonly PublishStatus[] = [
  'draft',
  'published',
] as const;

export const EDGE_TYPES: readonly EdgeType[] = [
  'saint_miracle',
  'miracle_source',
  'saint_source',
] as const;

/**
 * Which entity kind sits at each end of a typed edge. The type name reads
 * from → to, so `saint_miracle` runs from a Saint to a Miracle.
 *
 * This was previously only a comment. Both the write path (validating a
 * suggested edge before it is stored) and the read path (working out which end
 * is the related one) need it, and a comment cannot be checked.
 */
export const EDGE_ENDPOINT_KINDS: Record<
  EdgeType,
  { from: PublicEntityKind; to: PublicEntityKind }
> = {
  saint_miracle: { from: 'saint', to: 'miracle' },
  miracle_source: { from: 'miracle', to: 'source' },
  saint_source: { from: 'saint', to: 'source' },
};

export const SUGGESTION_STATUSES: readonly SuggestionStatus[] = [
  'submitted',
  'in_review',
  'accepted',
  'rejected',
] as const;

export const ROLES: readonly Role[] = [
  'viewer',
  'contributor',
  'reviewer',
  'admin',
] as const;

/**
 * Privilege order for the roles (ADR 0003): admin ≥ reviewer ≥ contributor ≥ viewer.
 *
 * This lives in shared because both the API guards and the web UI decide access
 * from it. It used to be written out twice, once per app, so a future role
 * inserted into the hierarchy could have left the two disagreeing about who may
 * do what.
 */
const ROLE_RANK: Record<Role, number> = {
  viewer: 0,
  contributor: 1,
  reviewer: 2,
  admin: 3,
};

/** True when `actual` is at least as privileged as `required`. */
export function roleAtLeast(actual: Role, required: Role): boolean {
  return ROLE_RANK[actual] >= ROLE_RANK[required];
}

export const PUBLIC_ENTITY_KINDS: readonly PublicEntityKind[] = [
  'saint',
  'miracle',
  'source',
] as const;

export const API_VERSION_PREFIX = '/v1' as const;


// ---------------------------------------------------------------------------
// Auth + Suggestions (ADR 0003 / vertical slice)
// ---------------------------------------------------------------------------

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
}

export interface DevLoginRequest {
  email: string;
  /** Defaults to contributor when omitted. */
  role?: Role;
}

export interface AuthSession {
  accessToken: string;
  user: AuthUser;
}

export type SuggestionPayloadKind = 'entity' | 'edge' | 'recognition';

/** Translation row proposed in a suggestion payload (schemaVersion 1). */
export interface SuggestionTranslationInputV1 {
  locale: string;
  field: string;
  value: string;
}

/** Citation row proposed against the target entity. */
export interface SuggestionCitationInputV1 {
  sourceId: string;
  locus: string;
  excerpt?: string | null;
  excerptLatin?: string | null;
}

/**
 * Edge attached to an entity suggestion.
 * `relatedId` is the other node; `direction` defaults by EdgeType convention
 * (saint_miracle: saint→miracle, etc.).
 */
export interface SuggestionEdgeInputV1 {
  type: EdgeType;
  relatedId: string;
  /** If `from`, target entity is fromId; if `to`, target is toId. */
  direction?: 'from' | 'to';
  citationId?: string | null;
  note?: string | null;
}

/** Entity create/update proposal (Contract-v1 scalars + related graph bits). */
export interface SuggestionEntityPayloadV1 {
  kind: 'entity';
  /** Defaults: create when no entityId, else update. */
  op?: 'create' | 'update';
  entityType: PublicEntityKind;
  entityId?: string | null;
  /** Scalar fields for Saint | Miracle | Source (no invented domain content). */
  fields?: {
    status?: PublishStatus;
    slug?: string | null;
    feastNote?: string | null;
    deathYear?: number | null;
    deathYearApprox?: boolean | null;
    approxDate?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    locationPrecision?: LocationPrecision | null;
    countryCode?: string | null;
    language?: string;
    author?: string | null;
    year?: number | null;
    shelfmark?: string | null;
    url?: string | null;
  };
  translations?: SuggestionTranslationInputV1[];
  citations?: SuggestionCitationInputV1[];
  edges?: SuggestionEdgeInputV1[];
}

/** Standalone edge insert proposal. */
export interface SuggestionEdgePayloadV1 {
  kind: 'edge';
  type: EdgeType;
  fromId: string;
  toId: string;
  citationId?: string | null;
  note?: string | null;
}

export type SuggestionPayloadV1 =
  | SuggestionEntityPayloadV1
  | SuggestionEdgePayloadV1
  | SuggestionRecognitionPayloadV1;

export interface SuggestionCreateRequest {
  schemaVersion: number;
  payload: SuggestionPayloadV1;
}

/** API view of a Suggestion row (ISO timestamps). */
export type SuggestionView = Suggestion;

export interface SuggestionRejectRequest {
  reviewNote?: string;
}

/** Publish-gate failure codes (HTTP 400 body `{ gates, message }`). */
export type PublishGateCode =
  | 'translation_required'
  | 'citation_required'
  /** No longer emitted since ADR 0006 (Nachtrag); kept so old clients still type-check. */
  | 'saint_miracle_edge_required';

export const PUBLISH_GATE_CODES: readonly PublishGateCode[] = [
  'translation_required',
  'citation_required',
  'saint_miracle_edge_required',
] as const;


// ---------------------------------------------------------------------------
// Location and ecclesiastical recognition (ADR 0006)
// ---------------------------------------------------------------------------

/** How precisely a miracle's coordinates are known. */
export type LocationPrecision = 'exact' | 'locality' | 'region' | 'country';

export const LOCATION_PRECISIONS: readonly LocationPrecision[] = [
  'exact',
  'locality',
  'region',
  'country',
] as const;

/** Which kind of ecclesiastical proceeding a Recognition records. */
export type RecognitionTrack =
  | 'alleged_phenomenon'
  | 'cause_of_saints'
  | 'other';

export const RECOGNITION_TRACKS: readonly RecognitionTrack[] = [
  'alleged_phenomenon',
  'cause_of_saints',
  'other',
] as const;

/**
 * Display grouping of a Recognition. A simplification by design: the
 * verbatim decision is `determination`, and the UI shows both (ADR 0006).
 */
export type RecognitionStanding =
  | 'under_examination'
  | 'approved'
  | 'cautioned'
  | 'not_approved';

export const RECOGNITION_STANDINGS: readonly RecognitionStanding[] = [
  'under_examination',
  'approved',
  'cautioned',
  'not_approved',
] as const;

/**
 * Who made or confirmed the decision a Recognition records (ADR 0011).
 * `holy_see`: the Pope or a Dicastery, including a bishop's determination
 * that the Dicastery confirmed. `diocesan`: the diocesan bishop alone.
 */
export type RecognitionAuthority = 'holy_see' | 'diocesan';

export const RECOGNITION_AUTHORITIES: readonly RecognitionAuthority[] = [
  'holy_see',
  'diocesan',
] as const;

/**
 * Sub-level of an approved miracle, highest first (ADR 0011):
 * `cause_of_saints` (a miracle approved for a beatification or
 * canonization), `holy_see` (Pope or Holy See), `diocesan` (bishop only).
 */
export type ApprovalLevel = 'cause_of_saints' | RecognitionAuthority;

export const APPROVAL_LEVELS: readonly ApprovalLevel[] = [
  'cause_of_saints',
  'holy_see',
  'diocesan',
] as const;

/**
 * The approval level of a recognition, or null when it is not an approval
 * or its authority is not recorded. A cause of saints is always decided by
 * the Holy See, so the track alone decides there.
 */
export function approvalLevelOf(recognition: {
  track: RecognitionTrack;
  standing: RecognitionStanding;
  authorityLevel?: RecognitionAuthority | null;
}): ApprovalLevel | null {
  if (recognition.standing !== 'approved') return null;
  if (recognition.track === 'cause_of_saints') return 'cause_of_saints';
  return recognition.authorityLevel ?? null;
}

/**
 * Filter value for "no published recognition". Not stored anywhere: the
 * absence of a backed decision is shown as unknown, never as a fact.
 */
export const STANDING_UNKNOWN = 'unknown' as const;
export type StandingFilter = RecognitionStanding | typeof STANDING_UNKNOWN;

export interface Recognition extends Timestamps {
  id: string;
  status: PublishStatus;
  miracleId: string;
  track: RecognitionTrack;
  standing: RecognitionStanding;
  determination?: string | null;
  decidedOn?: string | null;
  /** Null: not recorded (ADR 0011). */
  authorityLevel?: RecognitionAuthority | null;
  citationId: string;
}

/** Public view of a Recognition on the miracle detail page. */
export interface RecognitionView {
  id: string;
  track: RecognitionTrack;
  standing: RecognitionStanding;
  determination: string | null;
  decidedOn: string | null;
  /** Deciding authority, resolved through the content-locale fallback. */
  authority: string | null;
  /**
   * What this entry means, in one or two plain sentences (ADR 0012).
   * Resolved through the content-locale fallback; null when not written.
   */
  explanation: string | null;
  /**
   * The determination translated into the requested content locale (ADR 0012,
   * Nachtrag). Exact locale only; null when there is none.
   */
  determinationTranslation: string | null;
  /** Level of that authority, or null when not recorded (ADR 0011). */
  authorityLevel: RecognitionAuthority | null;
  citation: CitationView;
}

export interface MiracleLocation {
  latitude: number;
  longitude: number;
  precision: LocationPrecision;
}

/** Bounding box as west, south, east, north (WGS 84). */
export interface BoundingBox {
  west: number;
  south: number;
  east: number;
  north: number;
}

/**
 * Parse `west,south,east,north`. Returns null for anything malformed, so a
 * public read can ignore a bad filter rather than answer 400 (ADR 0004).
 * A west greater than east is a box across the antimeridian and is allowed.
 */
export function parseBoundingBox(raw: unknown): BoundingBox | null {
  if (typeof raw !== 'string') return null;
  const parts = raw.split(',');
  if (parts.length !== 4 || parts.some((p) => p.trim() === '')) return null;
  const [west, south, east, north] = parts.map(Number);
  if (![west, south, east, north].every(Number.isFinite)) return null;
  if (south < -90 || north > 90 || south > north) return null;
  if (west < -180 || west > 180 || east < -180 || east > 180) return null;
  return { west, south, east, north };
}

export function formatBoundingBox(box: BoundingBox): string {
  return [box.west, box.south, box.east, box.north]
    .map((n) => String(Math.round(n * 1e6) / 1e6))
    .join(',');
}

/** Error codes from validating proposed miracle location fields. */
export type LocationFieldError =
  | 'coordinates_unpaired'
  | 'latitude_out_of_range'
  | 'longitude_out_of_range'
  | 'precision_required'
  | 'precision_invalid'
  | 'country_code_invalid';

export interface LocationFieldsInput {
  latitude?: number | null;
  longitude?: number | null;
  locationPrecision?: string | null;
  countryCode?: string | null;
}

/**
 * The location invariants of ADR 0006, in one place for the write path and
 * the suggestion form. The database enforces the same rules as CHECK
 * constraints; this exists so a violation is a readable 400, not a 500.
 *
 * Validates the state after applying the input, so pass the merged values
 * when updating an existing miracle.
 */
export function validateLocationFields(
  input: LocationFieldsInput,
): LocationFieldError[] {
  const errors: LocationFieldError[] = [];
  const lat = input.latitude ?? null;
  const lng = input.longitude ?? null;

  if ((lat === null) !== (lng === null)) errors.push('coordinates_unpaired');
  if (lat !== null && !(Number.isFinite(lat) && lat >= -90 && lat <= 90)) {
    errors.push('latitude_out_of_range');
  }
  if (lng !== null && !(Number.isFinite(lng) && lng >= -180 && lng <= 180)) {
    errors.push('longitude_out_of_range');
  }

  const precision = input.locationPrecision ?? null;
  if (precision !== null) {
    if (!(LOCATION_PRECISIONS as readonly string[]).includes(precision)) {
      errors.push('precision_invalid');
    }
  } else if (lat !== null || lng !== null) {
    errors.push('precision_required');
  }

  const country = input.countryCode ?? null;
  if (country !== null && !/^[A-Z]{2}$/.test(country)) {
    errors.push('country_code_invalid');
  }
  return errors;
}

/** Row of GET /v1/miracles/points. */
export interface MiraclePoint {
  id: string;
  label: string;
  placeName: string | null;
  latitude: number;
  longitude: number;
  precision: LocationPrecision;
  /** Null: no published, backed recognition. Shown as unknown. */
  standing: RecognitionStanding | null;
  /** Set only when standing is approved and the level is known (ADR 0011). */
  approvalLevel: ApprovalLevel | null;
  /** Title image (ADR 0007), or null. */
  image: ImageView | null;
}

/** Upper bound for one points response (ADR 0006). */
export const MIRACLE_POINTS_MAX = 1000;

export interface MiraclePointsResponse {
  locale: ContentLocale;
  items: MiraclePoint[];
  /** All matching located miracles, independent of the cap. */
  total: number;
  /** True when total exceeds MIRACLE_POINTS_MAX and items were cut. */
  truncated: boolean;
}

/** Row of GET /v1/miracles. */
export interface MiracleListItem {
  id: string;
  label: string;
  snippet: string | null;
  approxDate: string | null;
  placeName: string | null;
  countryCode: string | null;
  location: MiracleLocation | null;
  standing: RecognitionStanding | null;
  /** Set only when standing is approved and the level is known (ADR 0011). */
  approvalLevel: ApprovalLevel | null;
  determination: string | null;
  /** Title image (ADR 0007), or null. */
  image: ImageView | null;
}

export interface MiracleListResponse {
  locale: ContentLocale;
  q: string;
  standing: StandingFilter[];
  /** Narrows `approved` to these levels; empty = all levels (ADR 0011). */
  level: ApprovalLevel[];
  country: string | null;
  items: MiracleListItem[];
  total: number;
  limit: number;
  offset: number;
}

/** Row of GET /v1/saints. */
export interface SaintListItem {
  id: string;
  label: string;
  snippet: string | null;
  deathYear: number | null;
  deathYearApprox: boolean | null;
  /** Published, non-deleted miracles linked by a saint_miracle edge. */
  miracleCount: number;
  /** Title image (ADR 0007), or null. */
  image: ImageView | null;
}

export interface SaintListResponse {
  locale: ContentLocale;
  q: string;
  items: SaintListItem[];
  total: number;
  limit: number;
  offset: number;
}

/** Recognition proposal (ADR 0006). Needs a citation: new or existing. */
export interface SuggestionRecognitionPayloadV1 {
  kind: 'recognition';
  miracleId: string;
  track: RecognitionTrack;
  standing: RecognitionStanding;
  determination?: string | null;
  decidedOn?: string | null;
  /** Who decided or confirmed (ADR 0011). Optional; null = not recorded. */
  authorityLevel?: RecognitionAuthority | null;
  status?: PublishStatus;
  /** Either a new citation… */
  citation?: SuggestionCitationInputV1;
  /** …or an existing one. Exactly one of the two. */
  citationId?: string | null;
  /** Translations of the recognition, e.g. field `authority`. */
  translations?: SuggestionTranslationInputV1[];
}


// ---------------------------------------------------------------------------
// Images (ADR 0007)
// ---------------------------------------------------------------------------

/** Entity kinds an image can belong to. */
export type ImageSubjectType = 'saint' | 'miracle';

export const IMAGE_SUBJECT_TYPES: readonly ImageSubjectType[] = [
  'saint',
  'miracle',
] as const;

export type ImageVariant = 'thumb' | 'large';

export const IMAGE_VARIANTS: readonly ImageVariant[] = ['thumb', 'large'] as const;

/** Longest edge in pixels per stored variant. */
export const IMAGE_VARIANT_MAX_EDGE: Record<ImageVariant, number> = {
  thumb: 480,
  large: 1280,
};

/**
 * The only file types the API stores and serves. Never SVG: an SVG can carry
 * script, and it would be served from the API's own origin.
 */
export const IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type ImageMimeType = (typeof IMAGE_MIME_TYPES)[number];

/** Public view of an image (ADR 0007). */
export interface ImageView {
  id: string;
  /** 0 is the title image. */
  position: number;
  alt: string | null;
  caption: string | null;
  /** As the source names it. Null when unknown (public domain only). */
  creator: string | null;
  /** License code, see `parseImageLicense`. */
  license: string;
  /** File page at the source, e.g. on Wikimedia Commons. */
  sourceUrl: string;
  /** Path relative to the API base, e.g. `/v1/images/abc/large`. */
  src: string;
  width: number;
  height: number;
  thumbSrc: string;
  thumbWidth: number;
  thumbHeight: number;
}

/** Row of GET /v1/images: an image with the entity it belongs to. */
export interface ImageCreditItem extends ImageView {
  subjectType: ImageSubjectType;
  subjectId: string;
  subjectLabel: string;
}

export interface ImageListResponse {
  locale: ContentLocale;
  items: ImageCreditItem[];
  total: number;
  limit: number;
  offset: number;
}

export interface ImageLicenseInfo {
  /** Normalised code, e.g. `CC-BY-SA-4.0` or `CC-BY-3.0-DE`. */
  code: string;
  /** Display name, e.g. `CC BY-SA 4.0`. Public domain is `null`: the UI words it. */
  label: string | null;
  /** Deed URL, or null for public domain. */
  url: string | null;
  publicDomain: boolean;
  /** CC BY and BY-SA: the creator must be named. */
  attributionRequired: boolean;
}

const CC_VERSIONS = ['2.0', '2.5', '3.0', '4.0'];

/**
 * The license rule of ADR 0007 in one place. Returns null for anything that
 * is not on the list (NC, ND, GFDL-only, fair use, unknown), so callers can
 * reject it. Accepts the codes as stored (`CC-BY-SA-4.0`) and, for the
 * Commons import, the short names Commons uses (`CC BY-SA 4.0`,
 * `Public domain`, `CC0`).
 */
export function parseImageLicense(raw: unknown): ImageLicenseInfo | null {
  if (typeof raw !== 'string') return null;
  const value = raw.trim();
  if (/^(pd|public domain)$/i.test(value)) {
    return {
      code: 'PD',
      label: null,
      url: null,
      publicDomain: true,
      attributionRequired: false,
    };
  }
  if (/^cc0(?:[- ]1\.0)?$/i.test(value)) {
    return {
      code: 'CC0-1.0',
      label: 'CC0 1.0',
      url: 'https://creativecommons.org/publicdomain/zero/1.0/',
      publicDomain: true,
      attributionRequired: false,
    };
  }
  const m = /^cc[- ]by(-sa)?[- ](\d\.\d)(?:[- ]([a-z]{2}))?$/i.exec(value);
  if (!m) return null;
  const sa = Boolean(m[1]);
  const version = m[2];
  const port = m[3]?.toLowerCase() ?? null;
  if (!CC_VERSIONS.includes(version)) return null;
  // CC 4.0 has no ported versions.
  if (port && version === '4.0') return null;
  const kind = sa ? 'by-sa' : 'by';
  return {
    code: `CC-${kind.toUpperCase()}-${version}${port ? `-${port.toUpperCase()}` : ''}`,
    label: `CC ${kind.toUpperCase()} ${version}${port ? ` ${port.toUpperCase()}` : ''}`,
    url: `https://creativecommons.org/licenses/${kind}/${version}/${port ? `${port}/` : ''}`,
    publicDomain: false,
    attributionRequired: true,
  };
}

/** Error codes from validating an image record before it is written. */
export type ImageRecordError =
  | 'subject_type_invalid'
  | 'license_not_allowed'
  | 'creator_required'
  | 'source_url_invalid'
  | 'alt_de_required'
  | 'position_invalid';

export interface ImageRecordInput {
  subjectType: string;
  position: number;
  license: string;
  creator?: string | null;
  sourceUrl: string;
  /** Alt texts by content locale. */
  alt: Record<string, string | undefined>;
}

/** The write-side rules of ADR 0007, shared by the import and its tests. */
export function validateImageRecord(input: ImageRecordInput): ImageRecordError[] {
  const errors: ImageRecordError[] = [];
  if (!(IMAGE_SUBJECT_TYPES as readonly string[]).includes(input.subjectType)) {
    errors.push('subject_type_invalid');
  }
  if (!Number.isInteger(input.position) || input.position < 0) {
    errors.push('position_invalid');
  }
  const license = parseImageLicense(input.license);
  if (!license || license.code !== input.license) {
    errors.push('license_not_allowed');
  } else if (license.attributionRequired && !(input.creator ?? '').trim()) {
    errors.push('creator_required');
  }
  if (!/^https:\/\/\S+$/.test(input.sourceUrl)) errors.push('source_url_invalid');
  if (!(input.alt.de ?? '').trim()) errors.push('alt_de_required');
  return errors;
}

/**
 * True when the recorded determination is already part of the quoted excerpt
 * (ignoring case and spacing). The detail page then prints the quote only,
 * and the curated import needs no separate translation of the determination
 * (ADR 0012).
 */
export function determinationInExcerpt(
  determination: string | null | undefined,
  excerpt: string | null | undefined,
): boolean {
  if (!determination || !excerpt) return false;
  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
  return norm(excerpt).includes(norm(determination));
}
