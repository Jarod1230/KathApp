import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  loadDataset,
  validateDataset,
  type CuratedDataset,
} from '../src/curated/dataset';
import { curatedId } from '../src/curated/ids';

const CURATED_DIR = resolve(__dirname, '../curated');

/**
 * A minimal dataset that passes. The names are deliberately synthetic: tests
 * must not look like curated knowledge (CLAUDE.md).
 */
function valid(): CuratedDataset {
  return {
    sources: [
      {
        key: 'stub-source',
        language: 'en',
        url: 'https://example.org/stub',
        title: { de: 'Stub-Quelle (Test)', en: 'Stub source (test)' },
      },
    ],
    saints: [
      {
        key: 'stub-saint',
        name: { de: 'Stub-Heiliger (Test)', en: 'Stub saint (test)' },
        shortBio: { de: 'Nur Test.', en: 'Test only.' },
        citations: [{ source: 'stub-source', locus: 'p. 1' }],
      },
    ],
    miracles: [
      {
        key: 'stub-miracle',
        countryCode: 'XX',
        location: { latitude: 1, longitude: 2, precision: 'locality' },
        locationNote: 'test',
        title: { de: 'Stub-Wunder (Test)', en: 'Stub miracle (test)' },
        summary: { de: 'Nur Test.', en: 'Test only.' },
        citations: [{ source: 'stub-source', locus: 'p. 2' }],
        recognitions: [
          {
            track: 'other',
            standing: 'under_examination',
            authority: { de: 'Test', en: 'Test' },
            citation: { source: 'stub-source', locus: 'p. 3' },
          },
        ],
        saints: [{ saint: 'stub-saint' }],
      },
    ],
  };
}

describe('curated dataset in the repository (ADR 0008)', () => {
  it('passes validation', () => {
    expect(validateDataset(loadDataset(CURATED_DIR))).toEqual([]);
  });

  it('gives every published miracle a source-backed recognition or says why not', () => {
    // Guadalupe is the one deliberate exception: its summary states that no
    // formal decision is recorded yet. Any other miracle without a
    // recognition is most likely an oversight.
    const data = loadDataset(CURATED_DIR);
    const without = data.miracles
      .filter((m) => (m.recognitions ?? []).length === 0)
      .map((m) => m.key);
    expect(without).toEqual(['guadalupe-1531']);
  });
});

describe('validateDataset', () => {
  it('accepts the minimal dataset', () => {
    expect(validateDataset(valid())).toEqual([]);
  });

  it('rejects a miracle without a citation', () => {
    const d = valid();
    d.miracles[0].citations = [];
    expect(validateDataset(d)).toEqual([
      'miracles.stub-miracle: at least one citation is required',
    ]);
  });

  it('rejects a saint without a citation', () => {
    const d = valid();
    d.saints[0].citations = [];
    expect(validateDataset(d)).toEqual([
      'saints.stub-saint: at least one citation is required',
    ]);
  });

  it('rejects a citation of an unknown source', () => {
    const d = valid();
    d.miracles[0].citations[0].source = 'nowhere';
    expect(validateDataset(d)).toEqual([
      'miracles.stub-miracle.citations[0]: citation source "nowhere" is not in sources.json',
    ]);
  });

  it('rejects a published entry that cites an unpublished source', () => {
    // The read path silently drops such a citation; the import must refuse.
    const d = valid();
    d.sources[0].status = 'draft';
    const errors = validateDataset(d);
    expect(errors).toContain(
      'miracles.stub-miracle.citations[0]: citation source "stub-source" is not published',
    );
    expect(errors).toContain(
      'miracles.stub-miracle.recognitions[0].citation: citation source "stub-source" is not published',
    );
  });

  it('accepts a draft entry citing a draft source', () => {
    const d = valid();
    d.sources[0].status = 'draft';
    d.saints[0].status = 'draft';
    d.miracles[0].status = 'draft';
    expect(validateDataset(d)).toEqual([]);
  });

  it('rejects a recognition without a citation', () => {
    const d = valid();
    // @ts-expect-error: the JSON can lack it even though the type cannot
    delete d.miracles[0].recognitions![0].citation;
    expect(validateDataset(d)).toEqual([
      'miracles.stub-miracle.recognitions[0].citation: citation is required',
    ]);
  });

  it('rejects an unknown recognition standing', () => {
    const d = valid();
    // @ts-expect-error: deliberately invalid
    d.miracles[0].recognitions![0].standing = 'recognised';
    expect(validateDataset(d)).toEqual([
      'miracles.stub-miracle.recognitions[0]: standing must be one of under_examination|approved|cautioned|not_approved',
    ]);
  });

  it('rejects a missing English translation', () => {
    const d = valid();
    d.miracles[0].title = { de: 'Nur deutsch', en: '' };
    expect(validateDataset(d)).toEqual([
      'miracles.stub-miracle: title.en is missing or empty',
    ]);
  });

  it('rejects coordinates out of range and requires their origin', () => {
    const d = valid();
    d.miracles[0].location = { latitude: 91, longitude: 2, precision: 'locality' };
    delete d.miracles[0].locationNote;
    expect(validateDataset(d)).toEqual([
      'miracles.stub-miracle: location: latitude_out_of_range',
      'miracles.stub-miracle: locationNote must say where the coordinates come from',
    ]);
  });

  it('rejects a link to an unknown or unpublished saint', () => {
    const unknown = valid();
    unknown.miracles[0].saints = [{ saint: 'nobody' }];
    expect(validateDataset(unknown)).toEqual([
      'miracles.stub-miracle.saints[0]: saint "nobody" is not in saints.json',
    ]);

    const draft = valid();
    draft.saints[0].status = 'draft';
    expect(validateDataset(draft)).toEqual([
      'miracles.stub-miracle.saints[0]: saint "stub-saint" is not published',
    ]);
  });

  it('rejects duplicate and malformed keys', () => {
    const d = valid();
    d.sources.push({ ...d.sources[0] });
    d.saints[0].key = 'Not A Key';
    const errors = validateDataset(d);
    expect(errors).toContain('sources.stub-source: duplicate key');
    expect(errors.some((e) => e.startsWith('saints[0]: key must match'))).toBe(true);
  });

  it('rejects a source without an https URL', () => {
    const d = valid();
    d.sources[0].url = 'http://example.org/stub';
    expect(validateDataset(d)).toEqual([
      'sources.stub-source: url must be an https URL',
    ]);
  });
});

describe('curatedId', () => {
  it('is the stable rule other imports rely on', () => {
    expect(curatedId('miracle', 'stub-miracle')).toBe('cur_miracle_stub-miracle');
    expect(curatedId('saint', 'stub-saint')).toBe('cur_saint_stub-saint');
  });
});
