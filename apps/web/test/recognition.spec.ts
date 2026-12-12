import { describe, expect, it } from 'vitest';
import { LOCATION_PRECISIONS } from '@kathapp/shared';
import i18n from '../src/i18n';
import {
  STANDING_COLOR_VAR,
  STANDING_FILTERS,
  markerShape,
  standingKey,
  levelsFromParam,
  levelsToParam,
  standingsFromParam,
  standingsToParam,
  formatDecidedOn,
} from '../src/lib/recognition';
import { determinationInExcerpt } from '@kathapp/shared';
import { tileConfig } from '../src/lib/mapConfig';

describe('standing helpers', () => {
  it('shows a missing standing as unknown, never as a decision', () => {
    expect(standingKey(null)).toBe('unknown');
    expect(standingKey('approved')).toBe('approved');
  });

  it('has a colour and a label in both languages for every filter value', () => {
    for (const value of STANDING_FILTERS) {
      expect(STANDING_COLOR_VAR[value]).toMatch(/^--color-/);
      for (const lng of ['de', 'en']) {
        const label = i18n.getFixedT(lng, 'entity')(`standing.${value}`);
        expect(label).not.toBe(`standing.${value}`);
      }
    }
  });

  it('gives each standing its own colour', () => {
    const colours = STANDING_FILTERS.map((v) => STANDING_COLOR_VAR[v]);
    expect(new Set(colours).size).toBe(colours.length);
  });

  it('parses the URL parameter, keeping only known values once', () => {
    expect(standingsFromParam('approved,bogus,approved, unknown')).toEqual([
      'approved',
      'unknown',
    ]);
    expect(standingsFromParam(undefined)).toEqual([]);
    expect(standingsFromParam(42)).toEqual([]);
  });

  it('writes the URL parameter in a stable order', () => {
    // Given in reverse, so an implementation that keeps input order fails.
    expect(standingsToParam(['unknown', 'approved'])).toBe('approved,unknown');
    expect(standingsToParam([])).toBeUndefined();
  });
});

describe('markerShape', () => {
  it('draws exact and locality as points, region and country as areas', () => {
    expect(markerShape('exact')).toEqual({ kind: 'point' });
    expect(markerShape('locality')).toEqual({ kind: 'point' });
    expect(markerShape('region').kind).toBe('area');
    expect(markerShape('country').kind).toBe('area');
  });

  it('draws a country larger than a region', () => {
    const region = markerShape('region');
    const country = markerShape('country');
    if (region.kind !== 'area' || country.kind !== 'area') throw new Error('expected areas');
    expect(country.radiusMeters).toBeGreaterThan(region.radiusMeters);
  });

  it('covers every precision', () => {
    for (const p of LOCATION_PRECISIONS) {
      expect(markerShape(p)).toBeDefined();
    }
  });
});

describe('tileConfig', () => {
  it('uses no tile server unless one is configured', () => {
    // The built-in basemap needs none; a default third-party server would
    // send every visitor's address there without anyone deciding so.
    expect(tileConfig({})).toBeNull();
  });

  it('uses a configured provider', () => {
    expect(
      tileConfig({
        VITE_MAP_TILE_URL: 'https://tiles.example.org/{z}/{x}/{y}.png',
        VITE_MAP_TILE_ATTRIBUTION: 'Example',
      }),
    ).toEqual({ url: 'https://tiles.example.org/{z}/{x}/{y}.png', attribution: 'Example' });
  });

  it('never drops the attribution for a custom provider', () => {
    const config = tileConfig({ VITE_MAP_TILE_URL: 'https://tiles.example.org/{z}/{x}/{y}.png' });
    expect(config?.attribution.length).toBeGreaterThan(0);
  });

  it('ignores a blank URL', () => {
    expect(tileConfig({ VITE_MAP_TILE_URL: '  ' })).toBeNull();
  });
});

describe('approval level helpers (ADR 0011)', () => {
  it('keeps known levels in level order, whatever order they come in', () => {
    expect(levelsFromParam('diocesan,bogus,cause_of_saints, holy_see')).toEqual([
      'cause_of_saints',
      'holy_see',
      'diocesan',
    ]);
    expect(levelsFromParam(undefined)).toEqual([]);
  });

  it('writes nothing for no level', () => {
    expect(levelsToParam([])).toBeUndefined();
    expect(levelsToParam(['diocesan', 'holy_see'])).toBe('holy_see,diocesan');
  });
});

describe('formatDecidedOn (ADR 0012)', () => {
  it('writes full and month dates out in the UI language', () => {
    expect(formatDecidedOn('1862-01-18', 'de')).toBe('18. Januar 1862');
    expect(formatDecidedOn('1862-01-18', 'en')).toBe('January 18, 1862');
    expect(formatDecidedOn('2016-04', 'de')).toBe('April 2016');
  });

  it('leaves anything else exactly as recorded', () => {
    expect(formatDecidedOn('2016', 'de')).toBe('2016');
    expect(formatDecidedOn('um 1263', 'de')).toBe('um 1263');
    expect(formatDecidedOn('2016-02-31', 'de')).toBe('2016-02-31');
    expect(formatDecidedOn('2016-13', 'de')).toBe('2016-13');
  });
});

describe('determinationInExcerpt', () => {
  it('ignores case and spacing, and is false without either text', () => {
    expect(determinationInExcerpt('Nihil  Obstat', 'the nihil obstat proposed')).toBe(true);
    expect(determinationInExcerpt('Nihil obstat', 'something else')).toBe(false);
    expect(determinationInExcerpt(null, 'x')).toBe(false);
    expect(determinationInExcerpt('x', null)).toBe(false);
  });
});
