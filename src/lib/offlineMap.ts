import type { StyleSpecification } from "maplibre-gl";
import { getSetting, setSetting } from "@/lib/db";
import { offlineTiles } from "@/lib/mapTiles";

/**
 * Vector map from OpenFreeMap (no key needed). The user can save the area
 * around their stops; saved files are served from the Cache API.
 * Terms for downloads: https://openfreemap.org/tos/
 */
const HOST = "https://tiles.openfreemap.org";
const STYLE_URL = `${HOST}/styles/dark`;
const CACHE_NAME = "ws-offline-map";
const SETTING_KEY = "trip.offlineMap";
const PARALLEL = 4;
/** The terms allow 50 MB; the rest is room for requests already under way. */
const MAX_DOWNLOAD_BYTES = 46_000_000;
/** Hill shading is only a backdrop, so its largest zoom level is skipped. */
const SHADING_MAX_ZOOM = 5;
/** Latin, macron vowels and punctuation. Japanese is drawn with system fonts. */
const GLYPH_RANGES = ["0-255", "256-511", "8192-8447"];

export interface OfflineMapInfo {
  savedAt: number;
  tiles: number;
  bytes: number;
  /** The size limit was reached before all close-up tiles were saved */
  trimmed: boolean;
  /** Stops the download covered, to tell when new ones were added */
  areaKey: string;
}

type Point = { lat: number; lng: number };

/** Tile URLs carry a dated build number, which changes about once a week. */
export function mapCacheKey(url: string): string {
  return url.replace(/\/planet\/[^/]+\//, "/planet/");
}

/** Rounded to roughly 1 km, so nudging a pin doesn't ask for a new download. */
export function offlineAreaKey(points: Point[]): string {
  return [
    ...new Set(points.map((p) => `${p.lat.toFixed(2)},${p.lng.toFixed(2)}`)),
  ]
    .sort()
    .join("|");
}

export function supportsOfflineMap(): boolean {
  return "caches" in globalThis;
}

async function findSaved(url: string): Promise<Response | undefined> {
  if (!supportsOfflineMap()) return undefined;
  const cache = await caches.open(CACHE_NAME);
  return cache.match(mapCacheKey(url));
}

/** Style and tile index should be current, so saved copies are only a fallback. */
function needsFreshCopy(url: string): boolean {
  return url === STYLE_URL || url === `${HOST}/planet`;
}

async function loadMapFile(
  url: string,
  signal?: AbortSignal,
): Promise<Response> {
  if (!needsFreshCopy(url)) {
    return (await findSaved(url)) ?? fetchMapFile(url, signal);
  }
  try {
    const limit = AbortSignal.timeout(6_000);
    return await fetchMapFile(url, limit);
  } catch (err) {
    const saved = await findSaved(url);
    if (saved) return saved;
    throw err;
  }
}

async function fetchMapFile(
  url: string,
  signal?: AbortSignal,
): Promise<Response> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Map file failed (${res.status}): ${url}`);
  return res;
}

export async function loadMapStyle(): Promise<StyleSpecification> {
  return (await loadMapFile(STYLE_URL)).json();
}

const PROTOCOL = "wsmap";

/** Sends OpenFreeMap requests through `loadMapFile`. */
export function rewriteMapUrl(url: string): { url: string } {
  return { url: url.replace(/^https:\/\//, `${PROTOCOL}://`) };
}

export async function handleMapRequest(
  request: { url: string; type?: string },
  controller: AbortController,
): Promise<{ data: unknown }> {
  const url = request.url.replace(`${PROTOCOL}://`, "https://");
  const res = await loadMapFile(url, controller.signal);
  return {
    data: request.type === "json" ? await res.json() : await res.arrayBuffer(),
  };
}

export const MAP_PROTOCOL = PROTOCOL;

export function getOfflineMapInfo(): Promise<OfflineMapInfo | null> {
  return getSetting<OfflineMapInfo | null>(SETTING_KEY, null);
}

export async function removeOfflineMap(): Promise<void> {
  await caches.delete(CACHE_NAME);
  await setSetting(SETTING_KEY, null);
}

export async function saveOfflineMap(
  points: Point[],
  onProgress: (done: number, total: number) => void,
  signal: AbortSignal,
): Promise<OfflineMapInfo> {
  const [style, index] = await Promise.all([
    fetchMapFile(STYLE_URL, signal).then(
      (r) => r.json() as Promise<StyleSpecification>,
    ),
    fetchMapFile(`${HOST}/planet`, signal).then(
      (r) => r.json() as Promise<{ tiles: string[] }>,
    ),
  ]);

  const tiles = offlineTiles(points);
  const fill = (template: string, t: { z: number; x: number; y: number }) =>
    template
      .replace("{z}", String(t.z))
      .replace("{x}", String(t.x))
      .replace("{y}", String(t.y));

  const urls = [STYLE_URL, `${HOST}/planet`];
  if (typeof style.sprite === "string") {
    for (const suffix of [".json", ".png", "@2x.json", "@2x.png"]) {
      urls.push(`${style.sprite}${suffix}`);
    }
  }
  const fonts = new Set<string>();
  for (const layer of style.layers) {
    const font = (layer.layout as Record<string, unknown> | undefined)?.[
      "text-font"
    ];
    if (Array.isArray(font)) fonts.add(font.join(","));
  }
  for (const font of fonts) {
    for (const range of GLYPH_RANGES) {
      urls.push(
        (style.glyphs ?? "")
          .replace("{fontstack}", encodeURIComponent(font))
          .replace("{range}", range),
      );
    }
  }
  for (const source of Object.values(style.sources)) {
    if (source.type !== "raster" || !source.tiles) continue;
    const maxzoom = Math.min(source.maxzoom ?? 6, SHADING_MAX_ZOOM);
    for (const t of tiles) {
      if (t.z <= maxzoom) urls.push(fill(source.tiles[0], t));
    }
  }
  const essentials = urls.length;
  for (const t of tiles) urls.push(fill(index.tiles[0], t));

  // Downloaded next to the current copy, which stays usable until this is done
  const nextName = `${CACHE_NAME}-next`;
  await caches.delete(nextName);
  const next = await caches.open(nextName);
  let bytes = 0;
  let downloaded = 0;
  let done = 0;
  let cursor = 0;
  onProgress(0, urls.length);

  const worker = async () => {
    while (cursor < urls.length) {
      // Tiles are ordered by zoom, so the limit only trims close-up detail
      if (downloaded >= MAX_DOWNLOAD_BYTES) return;
      const position = cursor++;
      const url = urls[position];
      const res = await fetch(url, { signal });
      if (res.ok) {
        const body = await res.arrayBuffer();
        bytes += body.byteLength;
        // Compressed size, where the server reports it
        downloaded +=
          Number(res.headers.get("Content-Length")) || body.byteLength;
        await next.put(
          mapCacheKey(url),
          new Response(body, {
            headers: {
              "Content-Type":
                res.headers.get("Content-Type") ?? "application/octet-stream",
            },
          }),
        );
      } else if (res.status !== 404 && res.status !== 204) {
        throw new Error(`Map download failed (${res.status})`);
      } else if (position < essentials && !url.includes("natural_earth")) {
        throw new Error(`Map file is missing: ${url}`);
      }
      onProgress(++done, urls.length);
    }
  };

  try {
    await Promise.all(Array.from({ length: PARALLEL }, worker));
    await caches.delete(CACHE_NAME);
    const cache = await caches.open(CACHE_NAME);
    for (const request of await next.keys()) {
      const res = await next.match(request);
      if (res) await cache.put(request, res);
    }
  } finally {
    await caches.delete(nextName);
  }

  // Otherwise the browser may clear it when space runs low
  await navigator.storage?.persist?.().catch(() => false);
  const info: OfflineMapInfo = {
    savedAt: Date.now(),
    tiles: tiles.length,
    bytes,
    trimmed: done < urls.length,
    areaKey: offlineAreaKey(points),
  };
  await setSetting(SETTING_KEY, info);
  return info;
}
