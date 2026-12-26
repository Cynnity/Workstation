/** Tile selection for the offline map. Pure maths, no network. */

export interface TileId {
  z: number;
  x: number;
  y: number;
}

/** OpenFreeMap allows at most 3,000 tiles per download started by the user. */
export const MAX_OFFLINE_TILES = 3_000;

/** The vector tiles stop at z14; the map enlarges those when zoomed further in. */
const DETAIL_ZOOMS = [8, 9, 10, 11, 12, 13, 14];
const JAPAN = { west: 128, south: 30, east: 146, north: 46 };
const OVERVIEW_MAX_ZOOM = 7;

export function tileAt(lat: number, lng: number, z: number): TileId {
  const n = 2 ** z;
  const rad = (Math.max(-85.05, Math.min(85.05, lat)) * Math.PI) / 180;
  const clamp = (v: number) => Math.max(0, Math.min(n - 1, Math.floor(v)));
  return {
    z,
    x: clamp(((lng + 180) / 360) * n),
    y: clamp(((1 - Math.asinh(Math.tan(rad)) / Math.PI) / 2) * n),
  };
}

/**
 * All of Japan at low zoom, then the surroundings of every stop in detail,
 * lowest zoom first so that a capped list loses detail rather than areas.
 */
export function offlineTiles(
  points: { lat: number; lng: number }[],
  max = MAX_OFFLINE_TILES,
): TileId[] {
  const tiles = new Map<string, TileId>();
  const add = (tile: TileId) => {
    if (tiles.size < max) tiles.set(`${tile.z}/${tile.x}/${tile.y}`, tile);
  };

  for (let z = 0; z <= OVERVIEW_MAX_ZOOM; z++) {
    const topLeft = tileAt(JAPAN.north, JAPAN.west, z);
    const bottomRight = tileAt(JAPAN.south, JAPAN.east, z);
    for (let x = topLeft.x; x <= bottomRight.x; x++) {
      for (let y = topLeft.y; y <= bottomRight.y; y++) add({ z, x, y });
    }
  }

  for (const z of DETAIL_ZOOMS) {
    const last = 2 ** z - 1;
    for (const point of points) {
      // The four tiles around the stop: at least half a tile on every side.
      // One zoom level down, the odd-numbered half says which side is nearer.
      const half = tileAt(point.lat, point.lng, z + 1);
      const left = Math.floor((half.x - 1) / 2);
      const top = Math.floor((half.y - 1) / 2);
      for (const x of [left, left + 1]) {
        for (const y of [top, top + 1]) {
          if (x >= 0 && y >= 0 && x <= last && y <= last) add({ z, x, y });
        }
      }
    }
  }
  return [...tiles.values()];
}
