import { describe, expect, it } from 'vitest';
import {
  formatBoundingBox,
  parseBoundingBox,
  validateLocationFields,
} from '../src/index';

describe('validateLocationFields (ADR 0006)', () => {
  it('accepts no location at all', () => {
    expect(validateLocationFields({})).toEqual([]);
  });

  it('accepts a complete location', () => {
    expect(
      validateLocationFields({
        latitude: 10.5,
        longitude: -20.25,
        locationPrecision: 'locality',
        countryCode: 'XX',
      }),
    ).toEqual([]);
  });

  it('accepts the range boundaries themselves', () => {
    expect(
      validateLocationFields({ latitude: -90, longitude: 180, locationPrecision: 'exact' }),
    ).toEqual([]);
  });

  it('rejects a latitude without a longitude', () => {
    expect(
      validateLocationFields({ latitude: 1, locationPrecision: 'exact' }),
    ).toContain('coordinates_unpaired');
  });

  it('rejects a longitude without a latitude', () => {
    expect(
      validateLocationFields({ longitude: 1, locationPrecision: 'exact' }),
    ).toContain('coordinates_unpaired');
  });

  it('rejects coordinates without a precision', () => {
    expect(validateLocationFields({ latitude: 1, longitude: 1 })).toEqual([
      'precision_required',
    ]);
  });

  it('rejects out-of-range coordinates', () => {
    const errors = validateLocationFields({
      latitude: 90.0001,
      longitude: -180.0001,
      locationPrecision: 'exact',
    });
    expect(errors).toContain('latitude_out_of_range');
    expect(errors).toContain('longitude_out_of_range');
  });

  it('rejects NaN, which passes every comparison-free check', () => {
    expect(
      validateLocationFields({ latitude: Number.NaN, longitude: 0, locationPrecision: 'exact' }),
    ).toContain('latitude_out_of_range');
  });

  it('rejects an unknown precision', () => {
    expect(validateLocationFields({ locationPrecision: 'street' })).toEqual([
      'precision_invalid',
    ]);
  });

  it('rejects a country code that is not two upper-case letters', () => {
    for (const code of ['de', 'DEU', 'D', '1A']) {
      expect(validateLocationFields({ countryCode: code })).toEqual([
        'country_code_invalid',
      ]);
    }
  });
});

describe('parseBoundingBox', () => {
  it('parses west,south,east,north', () => {
    expect(parseBoundingBox('-10,20.5,30,40')).toEqual({
      west: -10,
      south: 20.5,
      east: 30,
      north: 40,
    });
  });

  it('allows a box across the antimeridian (west > east)', () => {
    expect(parseBoundingBox('170,-10,-170,10')).not.toBeNull();
  });

  it('returns null for malformed input instead of throwing', () => {
    for (const raw of [undefined, '', '1,2,3', '1,2,3,4,5', 'a,b,c,d', '1,,3,4', 5]) {
      expect(parseBoundingBox(raw)).toBeNull();
    }
  });

  it('rejects a south above north and out-of-range values', () => {
    expect(parseBoundingBox('0,50,10,40')).toBeNull();
    expect(parseBoundingBox('0,-91,10,40')).toBeNull();
    expect(parseBoundingBox('-181,0,10,40')).toBeNull();
  });

  it('round-trips through formatBoundingBox', () => {
    const box = { west: -1.1234567, south: 2, east: 3, north: 4 };
    expect(parseBoundingBox(formatBoundingBox(box))).toEqual({
      west: -1.123457,
      south: 2,
      east: 3,
      north: 4,
    });
  });
});
