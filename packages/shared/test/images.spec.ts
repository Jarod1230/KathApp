import { describe, expect, it } from 'vitest';
import { parseImageLicense, validateImageRecord } from '../src/index';

describe('parseImageLicense (ADR 0007)', () => {
  it.each([
    ['Public domain', 'PD', null],
    ['PD', 'PD', null],
    ['CC0', 'CC0-1.0', 'https://creativecommons.org/publicdomain/zero/1.0/'],
    ['CC BY-SA 4.0', 'CC-BY-SA-4.0', 'https://creativecommons.org/licenses/by-sa/4.0/'],
    ['CC BY 2.5', 'CC-BY-2.5', 'https://creativecommons.org/licenses/by/2.5/'],
    ['CC-BY-SA-3.0-DE', 'CC-BY-SA-3.0-DE', 'https://creativecommons.org/licenses/by-sa/3.0/de/'],
    ['CC BY-SA 3.0 de', 'CC-BY-SA-3.0-DE', 'https://creativecommons.org/licenses/by-sa/3.0/de/'],
  ])('accepts %s as %s', (raw, code, url) => {
    const info = parseImageLicense(raw);
    expect(info?.code).toBe(code);
    expect(info?.url).toBe(url);
  });

  it.each([
    'CC BY-NC 4.0',
    'CC BY-ND 4.0',
    'CC BY-NC-SA 3.0',
    'GFDL',
    'Fair use',
    'CC BY-SA 1.5',
    'CC BY 4.0 de',
    '',
    null,
  ])('rejects %s', (raw) => {
    expect(parseImageLicense(raw)).toBeNull();
  });

  it('requires attribution for BY and BY-SA only', () => {
    expect(parseImageLicense('CC BY 4.0')?.attributionRequired).toBe(true);
    expect(parseImageLicense('CC BY-SA 4.0')?.attributionRequired).toBe(true);
    expect(parseImageLicense('CC0')?.attributionRequired).toBe(false);
    expect(parseImageLicense('PD')?.attributionRequired).toBe(false);
  });
});

describe('validateImageRecord (ADR 0007)', () => {
  const ok = {
    subjectType: 'miracle',
    position: 0,
    license: 'CC-BY-SA-4.0',
    creator: 'Example Creator (stub)',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Stub.jpg',
    alt: { de: 'Platzhalter-Alternativtext (stub)' },
  };

  it('accepts a complete record', () => {
    expect(validateImageRecord(ok)).toEqual([]);
  });

  it('rejects a BY license without creator', () => {
    expect(validateImageRecord({ ...ok, creator: '  ' })).toEqual(['creator_required']);
  });

  it('accepts public domain without creator', () => {
    expect(validateImageRecord({ ...ok, license: 'PD', creator: null })).toEqual([]);
  });

  it('rejects a license only in its display spelling', () => {
    // The stored code must be the normalised one, or two spellings of the
    // same license would sort and filter apart.
    expect(validateImageRecord({ ...ok, license: 'CC BY-SA 4.0' })).toEqual([
      'license_not_allowed',
    ]);
  });

  it('rejects a non-free license', () => {
    expect(validateImageRecord({ ...ok, license: 'CC-BY-NC-4.0' })).toEqual([
      'license_not_allowed',
    ]);
  });

  it('rejects other subjects, bad positions, plain http and a missing German alt text', () => {
    expect(
      validateImageRecord({
        ...ok,
        subjectType: 'source',
        position: -1,
        sourceUrl: 'http://example.org/x',
        alt: { en: 'only english' },
      }),
    ).toEqual([
      'subject_type_invalid',
      'position_invalid',
      'source_url_invalid',
      'alt_de_required',
    ]);
  });
});
