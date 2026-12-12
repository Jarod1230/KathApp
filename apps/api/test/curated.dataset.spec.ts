import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  isHolySeeUrl,
  loadDataset,
  validateDataset,
  type CuratedDataset,
  type CuratedRecognition,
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
        url: 'https://www.vatican.va/stub-test-only',
        title: { de: 'Stub-Quelle (Test)', en: 'Stub source (test)' },
        notes: { de: 'Stub-Beschreibung (Test)', en: 'Stub description (test)' },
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
            explanation: { de: 'Stub-Erklärung (Test)', en: 'Stub explanation (test)' },
            authorityLevel: 'diocesan',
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

  it('gives every miracle a recognition', () => {
    // Not a rule of the format (a miracle without one shows as "unknown"),
    // but in this dataset a missing one would be an oversight.
    const data = loadDataset(CURATED_DIR);
    const without = data.miracles
      .filter((m) => (m.recognitions ?? []).length === 0)
      .map((m) => m.key);
    expect(without).toEqual([]);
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

  it('rejects a source without a description', () => {
    const d = valid();
    delete (d.sources[0] as Partial<(typeof d.sources)[0]>).notes;
    expect(validateDataset(d)).toEqual([
      'sources.stub-source: notes is required with "de" and "en"',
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
      'saints.stub-saint: is linked to no published miracle; add a saint only with its miracle',
    ]);

    const draft = valid();
    draft.saints[0].status = 'draft';
    expect(validateDataset(draft)).toEqual([
      'miracles.stub-miracle.saints[0]: saint "stub-saint" is not published',
    ]);
  });

  it('admits a saint only together with a published miracle', () => {
    const alone = valid();
    alone.miracles[0].saints = [];
    expect(validateDataset(alone)).toEqual([
      'saints.stub-saint: is linked to no published miracle; add a saint only with its miracle',
    ]);

    const draftMiracle = valid();
    draftMiracle.miracles[0].status = 'draft';
    expect(validateDataset(draftMiracle)).toEqual([
      'saints.stub-saint: is linked to no published miracle; add a saint only with its miracle',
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

  it('requires an authority level on every recognition (ADR 0011)', () => {
    const d = valid();
    delete (d.miracles[0].recognitions![0] as Partial<CuratedRecognition>).authorityLevel;
    expect(validateDataset(d)).toEqual([
      'miracles.stub-miracle.recognitions[0]: authorityLevel must be one of holy_see|diocesan',
    ]);
  });

  it('requires a plain-language explanation on every recognition (ADR 0012)', () => {
    const d = valid();
    delete (d.miracles[0].recognitions![0] as Partial<CuratedRecognition>).explanation;
    expect(validateDataset(d)).toEqual([
      'miracles.stub-miracle.recognitions[0]: explanation is required with "de" and "en"',
    ]);
  });

  it('requires a quote translation into each locale the source is not in (ADR 0012)', () => {
    const d = valid();
    const r = d.miracles[0].recognitions![0];
    r.citation = { ...r.citation, excerpt: 'stub excerpt' };
    expect(validateDataset(d)).toEqual([
      'miracles.stub-miracle.recognitions[0].citation: excerptTranslation.de is required (the quote is in "en")',
    ]);
    r.citation.excerptTranslation = { de: 'Stub (Test)', en: 'Stub (test)' };
    expect(validateDataset(d)).toEqual([
      'miracles.stub-miracle.recognitions[0].citation: excerptTranslation.en repeats the quote in its own language',
    ]);
    r.citation.excerptTranslation = { de: 'Stub (Test)' };
    expect(validateDataset(d)).toEqual([]);
  });

  it('requires the translation on every quoted citation, not only on recognitions', () => {
    const d = valid();
    d.miracles[0].citations[0] = { ...d.miracles[0].citations[0], excerpt: 'stub excerpt' };
    expect(validateDataset(d)).toEqual([
      'miracles.stub-miracle.citations[0]: excerptTranslation.de is required (the quote is in "en")',
    ]);
  });

  it('asks for a determination translation only when the page prints the determination', () => {
    const d = valid();
    const r = d.miracles[0].recognitions![0];
    r.citation = { ...r.citation, excerpt: 'the stub formula was granted', excerptTranslation: { de: 'x' } };
    r.determination = 'Stub Formula';
    expect(validateDataset(d)).toEqual([]);
    r.determination = 'other stub words';
    expect(validateDataset(d)).toEqual([
      'miracles.stub-miracle.recognitions[0]: determinationTranslation.de is required (the quote is in "en")',
    ]);
  });

  it('refuses a cause of saints decided by a bishop alone', () => {
    const d = valid();
    d.miracles[0].recognitions![0].track = 'cause_of_saints';
    expect(validateDataset(d)).toEqual([
      'miracles.stub-miracle.recognitions[0]: a cause of saints is decided by the Holy See: authorityLevel must be holy_see',
    ]);
    d.miracles[0].recognitions![0].authorityLevel = 'holy_see';
    expect(validateDataset(d)).toEqual([]);
  });

  it('requires the current standing to cite a Holy See source', () => {
    const d = valid();
    d.sources.push({
      key: 'stub-diocese',
      language: 'en',
      url: 'https://example.org/stub-diocese',
      title: { de: 'Stub-Bistum (Test)', en: 'Stub diocese (test)' },
      notes: { de: 'Stub (Test)', en: 'Stub (test)' },
    });
    d.miracles[0].recognitions!.push({
      track: 'other',
      standing: 'approved',
      authority: { de: 'Test', en: 'Test' },
      explanation: { de: 'Stub-Erklärung (Test)', en: 'Stub explanation (test)' },
      authorityLevel: 'diocesan',
      citation: { source: 'stub-diocese', locus: 'p. 5' },
    });
    expect(validateDataset(d)).toEqual([
      'miracles.stub-miracle.recognitions[1]: the current standing must cite a Holy See source (*.va), not "stub-diocese"',
    ]);

    // An earlier entry may cite a diocese; only the last one counts.
    d.miracles[0].recognitions!.reverse();
    expect(validateDataset(d)).toEqual([]);
  });

  it('recognises Holy See hosts and nothing that merely contains them', () => {
    expect(isHolySeeUrl('https://press.vatican.va/x')).toBe(true);
    expect(isHolySeeUrl('https://www.vaticannews.va/x')).toBe(true);
    expect(isHolySeeUrl('https://vatican.va.example.org/x')).toBe(false);
    expect(isHolySeeUrl('https://example.org/vatican.va')).toBe(false);
  });

  it('rejects a source without an https URL', () => {
    const d = valid();
    d.sources[0].url = 'http://www.vatican.va/stub-test-only';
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
