import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { BoundingBox, MiraclePoint } from '@kathapp/shared';
import { BASEMAP_ATTRIBUTION, BASEMAP_MAX_ZOOM, tileConfig } from '../lib/mapConfig';
import { markerShape, standingKey } from '../lib/recognition';
import { loadBasemap } from '../lib/basemap';

/**
 * Leaflet used directly. react-leaflet is under the Hippocratic License,
 * which is not GPL-3.0 compatible (ADR 0006), and the wrapper would save
 * little here.
 *
 * The basemap is drawn from bundled Natural Earth data and styled through
 * CSS classes (global.css), so it follows the light and dark theme without
 * redrawing. Marker colours come from the same stylesheet.
 */
export interface MiracleMapProps {
  points: MiraclePoint[];
  /** Accessible name of the map region. */
  label: string;
  /** Called after the user pans or zooms. */
  onBoundsChange?: (box: BoundingBox) => void;
  /** Called when a marker's link is activated. */
  onSelect?: (id: string) => void;
  /** Text of the link inside a marker popup. */
  openLabel: string;
  /** Fit the view to the points once they first arrive. */
  fitToPoints?: boolean;
  /** Upper zoom bound when fitting; a single point would otherwise zoom far in. */
  fitMaxZoom?: number;
  /** Disable scroll-wheel zoom, for small maps inside a scrolling page. */
  quiet?: boolean;
  /** No border, radius or shadow: for a map that fills its container. */
  frameless?: boolean;
  className?: string;
}

function toBox(bounds: L.LatLngBounds): BoundingBox {
  const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
  return {
    west: clamp(bounds.getWest(), -180, 180),
    south: clamp(bounds.getSouth(), -90, 90),
    east: clamp(bounds.getEast(), -180, 180),
    north: clamp(bounds.getNorth(), -90, 90),
  };
}

/** Popup content built as DOM nodes, never as HTML strings from data. */
function popupContent(
  point: MiraclePoint,
  openLabel: string,
  onSelect?: (id: string) => void,
): HTMLElement {
  const root = document.createElement('div');
  const title = document.createElement('strong');
  title.className = 'kath-popup-title';
  title.textContent = point.label;
  root.appendChild(title);
  if (point.placeName) {
    const place = document.createElement('div');
    place.className = 'kath-popup-place';
    place.textContent = point.placeName;
    root.appendChild(place);
  }
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = openLabel;
  button.className = 'kath-map-open';
  button.addEventListener('click', () => onSelect?.(point.id));
  root.appendChild(button);
  return root;
}

export function MiracleMap({
  points,
  label,
  onBoundsChange,
  onSelect,
  openLabel,
  fitToPoints = false,
  fitMaxZoom = 6,
  quiet = false,
  frameless = false,
  className,
}: MiracleMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const fittedRef = useRef(false);
  const callbacks = useRef({ onBoundsChange, onSelect });
  callbacks.current = { onBoundsChange, onSelect };

  useEffect(() => {
    if (!containerRef.current) return;
    const tiles = tileConfig(import.meta.env);
    const map = L.map(containerRef.current, {
      center: [35, 10],
      zoom: 2,
      minZoom: 1,
      maxZoom: tiles ? 18 : BASEMAP_MAX_ZOOM,
      maxBounds: [
        [-80, -220],
        [86, 220],
      ],
      maxBoundsViscosity: 0.8,
      scrollWheelZoom: !quiet,
      zoomSnap: 0.5,
      attributionControl: true,
      zoomControl: false,
    });
    L.control.zoom({ position: frameless ? 'bottomright' : 'topleft' }).addTo(map);
    map.attributionControl.setPrefix(false);
    map.attributionControl.addAttribution(BASEMAP_ATTRIBUTION);

    const basemapPane = map.createPane('kath-basemap');
    basemapPane.style.zIndex = '150';
    let cancelled = false;
    void loadBasemap().then(({ land, borders, coast, graticule }) => {
      if (cancelled) return;
      const renderer = L.svg({ pane: 'kath-basemap', padding: 0.5 });
      // `renderer` is a valid Path option that @types/leaflet omits from
      // GeoJSONOptions; it puts the basemap into its own pane.
      const add = (data: Parameters<typeof L.geoJSON>[0], className: string) =>
        L.geoJSON(data, {
          pane: 'kath-basemap',
          interactive: false,
          style: () => ({ className, interactive: false }),
          renderer,
        } as L.GeoJSONOptions).addTo(map);
      add(graticule, 'kath-graticule');
      add(land, 'kath-land');
      add(borders, 'kath-borders');
      add(coast, 'kath-coast');
    });

    if (tiles) {
      L.tileLayer(tiles.url, { attribution: tiles.attribution, maxZoom: 18 }).addTo(map);
    }
    layerRef.current = L.layerGroup().addTo(map);
    map.on('moveend', () => callbacks.current.onBoundsChange?.(toBox(map.getBounds())));
    mapRef.current = map;
    return () => {
      cancelled = true;
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      fittedRef.current = false;
    };
  }, [quiet, frameless]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();

    for (const point of points) {
      const key = standingKey(point.standing);
      const level = point.approvalLevel ? ` kath-marker--level-${point.approvalLevel}` : '';
      const areaLevel = point.approvalLevel ? ` kath-area--level-${point.approvalLevel}` : '';
      const shape = markerShape(point.precision);
      const latLng: L.LatLngTuple = [point.latitude, point.longitude];
      const marker =
        shape.kind === 'point'
          ? L.circleMarker(latLng, {
              radius: point.approvalLevel === 'cause_of_saints' ? 8 : 7,
              className: `kath-marker kath-marker--${key}${level}`,
            })
          : L.featureGroup([
              L.circle(latLng, {
                radius: shape.radiusMeters,
                className: `kath-area kath-area--${key}`,
              }),
              // A dashed ring of fixed screen size, so an approximate place
              // stays visible at world zoom where its area is a few pixels.
              L.circleMarker(latLng, {
                radius: 9,
                className: `kath-area kath-area--${key} kath-area-ring${areaLevel}`,
              }),
            ]);
      marker
        .bindTooltip(point.label, { direction: 'top', offset: [0, -8] })
        .bindPopup(() => popupContent(point, openLabel, callbacks.current.onSelect))
        .addTo(layer);
    }

    if (fitToPoints && !fittedRef.current && points.length > 0) {
      fittedRef.current = true;
      const bounds = L.latLngBounds(points.map((p) => [p.latitude, p.longitude]));
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: fitMaxZoom });
    }
  }, [points, openLabel, fitToPoints, fitMaxZoom]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={label}
      data-testid="miracle-map"
      className={`kath-map z-0 overflow-hidden ${
        frameless ? '' : 'rounded-lg border border-border shadow-elev-1'
      } ${className ?? 'h-[28rem]'}`}
    />
  );
}
