import { feature, mesh } from 'topojson-client';
import type { Feature, FeatureCollection, Geometry, MultiLineString } from 'geojson';
import type { GeometryCollection, Topology } from 'topojson-specification';

/**
 * The built-in basemap: land and country borders from Natural Earth 1:50m
 * (public domain, via the ISC-licensed `world-atlas` package), plus a 30°
 * graticule. Loaded on first use as its own chunk, so pages without a map
 * do not pay for it.
 */
export interface Basemap {
  land: Feature<Geometry> | FeatureCollection<Geometry>;
  borders: MultiLineString;
  coast: MultiLineString;
  graticule: FeatureCollection<Geometry>;
}

let cached: Promise<Basemap> | null = null;

type Position = number[];

/**
 * Natural Earth rings that cross the antimeridian (Russia, Fiji) jump from
 * +180 to -180 between two points. On a flat map Leaflet draws that jump as
 * a band across the world. Unwrapping keeps each ring continuous, letting it
 * run past 180°, which Leaflet draws correctly.
 */
export function unwrapRing(ring: Position[]): Position[] {
  const out: Position[] = [];
  let shift = 0;
  ring.forEach((point, i) => {
    if (i > 0) {
      const delta = point[0] - ring[i - 1][0];
      if (delta > 180) shift -= 360;
      else if (delta < -180) shift += 360;
    }
    out.push([point[0] + shift, point[1]]);
  });
  return out;
}

/** Lines are split at the jump instead: a coastline is not a closed ring. */
export function splitLine(line: Position[]): Position[][] {
  const parts: Position[][] = [[]];
  line.forEach((point, i) => {
    if (i > 0 && Math.abs(point[0] - line[i - 1][0]) > 180) parts.push([]);
    parts[parts.length - 1].push(point);
  });
  return parts.filter((part) => part.length > 1);
}

function unwrapGeometry(geometry: Geometry): Geometry {
  switch (geometry.type) {
    case 'Polygon':
      return { ...geometry, coordinates: geometry.coordinates.map(unwrapRing) };
    case 'MultiPolygon':
      return {
        ...geometry,
        coordinates: geometry.coordinates.map((polygon) => polygon.map(unwrapRing)),
      };
    default:
      return geometry;
  }
}

function splitMesh(lines: MultiLineString): MultiLineString {
  return { ...lines, coordinates: lines.coordinates.flatMap(splitLine) };
}

function graticule(step = 30): FeatureCollection<Geometry> {
  const lines: Feature<Geometry>[] = [];
  for (let lng = -180; lng <= 180; lng += step) {
    const coords: [number, number][] = [];
    for (let lat = -80; lat <= 85; lat += 5) coords.push([lng, lat]);
    lines.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } });
  }
  for (let lat = -60; lat <= 80; lat += step) {
    const coords: [number, number][] = [];
    for (let lng = -180; lng <= 180; lng += 5) coords.push([lng, lat]);
    lines.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } });
  }
  return { type: 'FeatureCollection', features: lines };
}

export function loadBasemap(): Promise<Basemap> {
  cached ??= import('world-atlas/countries-50m.json').then((mod) => {
    const topo = (mod.default ?? mod) as unknown as Topology<{
      land: GeometryCollection;
      countries: GeometryCollection;
    }>;
    // Land as countries minus Antarctica (ISO numeric 010): its ring runs
    // through the pole, which Web Mercator cannot draw, and Leaflet then
    // paints a band across the top of the map.
    const countries = feature(topo, topo.objects.countries) as FeatureCollection<Geometry>;
    const land: FeatureCollection<Geometry> = {
      type: 'FeatureCollection',
      features: countries.features
        .filter((f) => String(f.id) !== '010')
        .map((f) => ({ ...f, geometry: unwrapGeometry(f.geometry) })),
    };
    return {
      land,
      borders: splitMesh(mesh(topo, topo.objects.countries, (a, b) => a !== b)),
      coast: splitMesh(
        mesh(topo, topo.objects.countries, (a, b) => a === b && String(a.id) !== '010'),
      ),
      graticule: graticule(),
    };
  });
  return cached;
}
