import {
  validateLocationFields,
  type LocationFieldError,
  type LocationPrecision,
  type PublishStatus,
  type RecognitionAuthority,
  type RecognitionStanding,
  type RecognitionTrack,
  type SuggestionRecognitionPayloadV1,
} from '@kathapp/shared';

/** Raw text inputs of the location fieldset, as typed. */
export interface LocationInputs {
  latitude: string;
  longitude: string;
  precision: string;
  countryCode: string;
}

export type LocationFields = {
  latitude?: number;
  longitude?: number;
  locationPrecision?: LocationPrecision;
  countryCode?: string;
};

/** Accepts a comma as decimal separator, as German keyboards produce it. */
function parseCoordinate(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  return Number(trimmed.replace(',', '.'));
}

/**
 * Turn the typed location into payload fields, with the same rules the API
 * and the database apply (ADR 0006). Empty inputs produce no fields at all.
 */
export function buildLocationFields(inputs: LocationInputs): {
  fields: LocationFields;
  errors: LocationFieldError[];
} {
  const latitude = parseCoordinate(inputs.latitude);
  const longitude = parseCoordinate(inputs.longitude);
  const precision = inputs.precision.trim() || null;
  const countryCode = inputs.countryCode.trim().toUpperCase() || null;

  const errors = validateLocationFields({
    latitude,
    longitude,
    locationPrecision: precision,
    countryCode,
  });

  const fields: LocationFields = {};
  if (latitude !== null) fields.latitude = latitude;
  if (longitude !== null) fields.longitude = longitude;
  if (precision !== null) fields.locationPrecision = precision as LocationPrecision;
  if (countryCode !== null) fields.countryCode = countryCode;
  return { fields, errors };
}

export interface RecognitionInputs {
  miracleId: string;
  track: RecognitionTrack;
  standing: RecognitionStanding;
  determination: string;
  decidedOn: string;
  authority: string;
  /** '' = not recorded (ADR 0011). */
  authorityLevel: RecognitionAuthority | '';
  contentLocale: string;
  status: PublishStatus;
  sourceId: string;
  locus: string;
  excerpt: string;
  excerptLatin: string;
}

export type RecognitionPayloadError = 'miracle_required' | 'citation_required';

/**
 * A recognition is never proposed without a source: the citation is
 * required here, not optional as it is for an entity (ADR 0006).
 */
export function buildRecognitionPayload(
  inputs: RecognitionInputs,
): { payload: SuggestionRecognitionPayloadV1 | null; errors: RecognitionPayloadError[] } {
  const errors: RecognitionPayloadError[] = [];
  if (!inputs.miracleId.trim()) errors.push('miracle_required');
  if (!inputs.sourceId.trim() || !inputs.locus.trim()) errors.push('citation_required');
  if (errors.length) return { payload: null, errors };

  const authority = inputs.authority.trim();
  return {
    errors,
    payload: {
      kind: 'recognition',
      miracleId: inputs.miracleId.trim(),
      track: inputs.track,
      standing: inputs.standing,
      determination: inputs.determination.trim() || null,
      decidedOn: inputs.decidedOn.trim() || null,
      authorityLevel: inputs.authorityLevel || null,
      status: inputs.status,
      citation: {
        sourceId: inputs.sourceId.trim(),
        locus: inputs.locus.trim(),
        excerpt: inputs.excerpt.trim() || null,
        excerptLatin: inputs.excerptLatin.trim() || null,
      },
      translations: authority
        ? [{ locale: inputs.contentLocale, field: 'authority', value: authority }]
        : [],
    },
  };
}
