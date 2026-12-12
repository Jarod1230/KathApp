import { describe, expect, it } from 'vitest';
import {
  buildLocationFields,
  buildRecognitionPayload,
  type RecognitionInputs,
} from '../src/lib/suggestionPayload';

const empty = { latitude: '', longitude: '', precision: '', countryCode: '' };

describe('buildLocationFields', () => {
  it('produces no fields and no errors for an empty fieldset', () => {
    expect(buildLocationFields(empty)).toEqual({ fields: {}, errors: [] });
  });

  it('accepts a comma as decimal separator and upper-cases the country', () => {
    expect(
      buildLocationFields({
        latitude: '12,5',
        longitude: ' -7.25 ',
        precision: 'locality',
        countryCode: 'xx',
      }),
    ).toEqual({
      fields: {
        latitude: 12.5,
        longitude: -7.25,
        locationPrecision: 'locality',
        countryCode: 'XX',
      },
      errors: [],
    });
  });

  it('reports the same errors the API would', () => {
    expect(buildLocationFields({ ...empty, latitude: '1' }).errors).toEqual(
      expect.arrayContaining(['coordinates_unpaired', 'precision_required']),
    );
    expect(
      buildLocationFields({ ...empty, latitude: 'abc', longitude: '1', precision: 'exact' }).errors,
    ).toContain('latitude_out_of_range');
  });
});

const base: RecognitionInputs = {
  miracleId: 'm1',
  track: 'other',
  standing: 'under_examination',
  determination: '',
  decidedOn: '',
  authority: '',
  authorityLevel: '',
  contentLocale: 'de',
  status: 'draft',
  sourceId: 's1',
  locus: 'p. 1 (stub)',
  excerpt: '',
  excerptLatin: '',
};

describe('buildRecognitionPayload', () => {
  it('requires a miracle and a citation', () => {
    expect(buildRecognitionPayload({ ...base, miracleId: ' ' }).errors).toEqual([
      'miracle_required',
    ]);
    expect(buildRecognitionPayload({ ...base, locus: '' }).errors).toEqual([
      'citation_required',
    ]);
    expect(buildRecognitionPayload({ ...base, sourceId: '' }).payload).toBeNull();
  });

  it('builds a recognition with its citation, and the authority as translation', () => {
    const { payload } = buildRecognitionPayload({
      ...base,
      determination: ' stub formula ',
      authority: 'Stub authority',
    });

    expect(payload).toMatchObject({
      kind: 'recognition',
      miracleId: 'm1',
      determination: 'stub formula',
      decidedOn: null,
      citation: { sourceId: 's1', locus: 'p. 1 (stub)', excerpt: null },
      translations: [{ locale: 'de', field: 'authority', value: 'Stub authority' }],
    });
    expect(payload?.citationId).toBeUndefined();
  });

  it('sends no empty authority translation', () => {
    expect(buildRecognitionPayload(base).payload?.translations).toEqual([]);
    expect(buildRecognitionPayload(base).payload?.authorityLevel).toBeNull();
    expect(
      buildRecognitionPayload({ ...base, authorityLevel: 'diocesan' }).payload?.authorityLevel,
    ).toBe('diocesan');
  });
});
