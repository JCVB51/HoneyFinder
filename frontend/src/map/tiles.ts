/** Configurable raster tile basemap for the Discover map prototype. */

const DEFAULT_OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'

/**
 * Tile template for MapLibre raster sources (`{z}/{x}/{y}`).
 * Override with VITE_MAP_TILE_URL when switching providers later.
 * Do not put API keys in this default — OSM standard tiles need none.
 */
export function getMapTileUrl(): string {
  const fromEnv = (import.meta.env.VITE_MAP_TILE_URL as string | undefined)?.trim()
  return fromEnv || DEFAULT_OSM_TILE_URL
}

export function isDefaultOsmTileUrl(url = getMapTileUrl()): boolean {
  return url === DEFAULT_OSM_TILE_URL
}

/** MapLibre style using a single raster tile source (visible viewport only; no prefetch). */
export function buildRasterBasemapStyle(tileUrl = getMapTileUrl()) {
  return {
    version: 8 as const,
    name: 'HoneyFinder raster basemap',
    sources: {
      'hf-raster': {
        type: 'raster' as const,
        tiles: [tileUrl],
        tileSize: 256,
        attribution: '© OpenStreetMap contributors',
        maxzoom: 19,
      },
    },
    layers: [
      {
        id: 'hf-raster-layer',
        type: 'raster' as const,
        source: 'hf-raster',
      },
    ],
  }
}
