/**
 * Map tile configuration (ADR 0006). The default points at the public
 * OpenStreetMap tile servers, whose usage policy covers development and light
 * use only. A public deployment sets VITE_MAP_TILE_URL to a provider it is
 * allowed to use, and VITE_MAP_TILE_ATTRIBUTION to that provider's notice.
 */
export const DEFAULT_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const DEFAULT_TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende';

export interface TileConfig {
  url: string;
  attribution: string;
}

export function tileConfig(env: {
  VITE_MAP_TILE_URL?: string;
  VITE_MAP_TILE_ATTRIBUTION?: string;
}): TileConfig {
  const url = env.VITE_MAP_TILE_URL?.trim();
  const attribution = env.VITE_MAP_TILE_ATTRIBUTION?.trim();
  if (url) {
    // A custom provider without its own notice would silently drop the
    // attribution its licence requires; keep the URL as a visible fallback.
    return { url, attribution: attribution || url };
  }
  return { url: DEFAULT_TILE_URL, attribution: DEFAULT_TILE_ATTRIBUTION };
}
