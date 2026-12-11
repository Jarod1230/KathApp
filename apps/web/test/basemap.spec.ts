import { describe, expect, it } from 'vitest';
import { splitLine, unwrapRing } from '../src/lib/basemap';

describe('basemap antimeridian handling', () => {
  it('keeps a ring that crosses 180° continuous', () => {
    // Without unwrapping, Leaflet draws the +179 → -179 step as a line
    // across the whole map.
    const ring = [
      [178, 65],
      [179.5, 66],
      [-179.5, 66],
      [-178, 65],
      [178, 65],
    ];
    const out = unwrapRing(ring);
    for (let i = 1; i < out.length; i++) {
      expect(Math.abs(out[i][0] - out[i - 1][0])).toBeLessThan(180);
    }
    expect(out[2][0]).toBeCloseTo(180.5);
  });

  it('leaves an ordinary ring untouched', () => {
    const ring = [
      [10, 50],
      [11, 51],
      [12, 50],
      [10, 50],
    ];
    expect(unwrapRing(ring)).toEqual(ring);
  });

  it('splits a line at the jump instead of joining across the map', () => {
    const parts = splitLine([
      [178, 65],
      [179.9, 66],
      [-179.9, 66],
      [-178, 65],
    ]);
    expect(parts).toHaveLength(2);
  });
});
