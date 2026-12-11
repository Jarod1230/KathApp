/**
 * Map configuration. By default the map draws its own basemap from Natural
 * Earth data bundled with the app (public domain): no tile server, no request
 * to a third party, and a look that follows the app's light and dark theme.
 *
 * A deployment that wants street-level detail sets VITE_MAP_TILE_URL to a
 * tile provider it is allowed to use, and VITE_MAP_TILE_ATTRIBUTION to that
 * provider's notice. The tiles are then drawn above the built-in basemap.
 */
export const BASEMAP_ATTRIBUTION =
  'Kartengrundlage: <a href="https://www.naturalearthdata.com/">Natural Earth</a>';

/** Natural Earth 1:50m carries no detail beyond roughly this zoom. */
export const BASEMAP_MAX_ZOOM = 8;

export interface TileConfig {
  url: string;
  attribution: string;
}

/** The configured tile layer, or null for the built-in basemap alone. */
export function tileConfig(env: {
  VITE_MAP_TILE_URL?: string;
  VITE_MAP_TILE_ATTRIBUTION?: string;
}): TileConfig | null {
  const url = env.VITE_MAP_TILE_URL?.trim();
  if (!url) return null;
  const attribution = env.VITE_MAP_TILE_ATTRIBUTION?.trim();
  // A custom provider without its own notice would silently drop the
  // attribution its licence requires; keep the URL as a visible fallback.
  return { url, attribution: attribution || url };
}
