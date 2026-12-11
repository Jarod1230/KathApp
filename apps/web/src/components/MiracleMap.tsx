import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { BoundingBox, MiraclePoint } from '@kathapp/shared';
import { tileConfig } from '../lib/mapConfig';
import { STANDING_COLOR_VAR, markerShape, standingKey } from '../lib/recognition';

/**
 * Leaflet used directly. react-leaflet is under the Hippocratic License,
 * which is not GPL-3.0 compatible (ADR 0006), and the wrapper would save
 * little here.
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
  className?: string;
}

function cssVar(name: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name);
  return value.trim() || '#888888';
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
  title.textContent = point.label;
  root.appendChild(title);
  if (point.placeName) {
    const place = document.createElement('div');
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
      center: [30, 10],
      zoom: 2,
      worldCopyJump: true,
    });
    L.tileLayer(tiles.url, { attribution: tiles.attribution, maxZoom: 18 }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    map.on('moveend', () => callbacks.current.onBoundsChange?.(toBox(map.getBounds())));
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      fittedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();

    for (const point of points) {
      const color = cssVar(STANDING_COLOR_VAR[standingKey(point.standing)]);
      const shape = markerShape(point.precision);
      const latLng: L.LatLngTuple = [point.latitude, point.longitude];
      const marker =
        shape.kind === 'point'
          ? L.circleMarker(latLng, {
              radius: 7,
              color: '#ffffff',
              weight: 2,
              fillColor: color,
              fillOpacity: 0.95,
            })
          : L.circle(latLng, {
              radius: shape.radiusMeters,
              color,
              weight: 2,
              dashArray: '4 4',
              fillColor: color,
              fillOpacity: 0.15,
            });
      marker
        .bindTooltip(point.label)
        .bindPopup(() => popupContent(point, openLabel, callbacks.current.onSelect))
        .addTo(layer);
    }

    if (fitToPoints && !fittedRef.current && points.length > 0) {
      fittedRef.current = true;
      const bounds = L.latLngBounds(points.map((p) => [p.latitude, p.longitude]));
      map.fitBounds(bounds, { padding: [32, 32], maxZoom: 9 });
    }
  }, [points, openLabel, fitToPoints]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={label}
      data-testid="miracle-map"
      className={`z-0 overflow-hidden rounded-md border border-border ${className ?? 'h-[28rem]'}`}
    />
  );
}
