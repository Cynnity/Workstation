import { placeName, toJapanesePlace, type JapanesePlace } from "@/lib/travel";
import { getSetting, setSetting } from "./db";
import { fetchLiveRates, type CachedRates } from "./currency";

// ======================= OPEN-METEO WEATHER =======================
export interface WeatherData {
  city: string;
  latitude: number;
  longitude: number;
  tempF: number;
  tempC: number;
  feelsLikeF: number;
  windMph: number;
  humidity: number;
  condition: string;
  hourly: { timeLabel: string; tempF: number; tempC: number }[];
  updatedAt: number;
}

const WEATHER_CACHE_KEY = "api.weatherCache";
const WEATHER_CITY_KEY = "api.weatherCity";

function wmoCodeToCondition(code: number): string {
  if (code === 0) return "Clear sky";
  if (code <= 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if (code <= 48) return "Foggy";
  if (code <= 57) return "Drizzle";
  if (code <= 67) return "Rain";
  if (code <= 77) return "Snow";
  if (code <= 82) return "Showers";
  if (code <= 86) return "Snow showers";
  return "Thunderstorm";
}

export async function getSavedWeatherCity(): Promise<{
  city: string;
  latitude: number;
  longitude: number;
}> {
  return getSetting(WEATHER_CITY_KEY, {
    city: "Tokyo",
    latitude: 35.6762,
    longitude: 139.6503,
  });
}

export async function setSavedWeatherCity(loc: {
  city: string;
  latitude: number;
  longitude: number;
}): Promise<void> {
  await setSetting(WEATHER_CITY_KEY, loc);
}

export async function searchCityCoords(
  query: string,
): Promise<{ city: string; latitude: number; longitude: number } | null> {
  const clean = query.trim();
  if (!clean) return null;
  const res = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(clean)}&count=1&language=en&format=json`,
  );
  if (!res.ok) return null;
  const data = (await res.json()) as {
    results?: { name: string; country?: string; latitude: number; longitude: number }[];
  };
  const hit = data.results?.[0];
  if (!hit) return null;
  return {
    city: hit.country ? `${hit.name}, ${hit.country}` : hit.name,
    latitude: hit.latitude,
    longitude: hit.longitude,
  };
}

export async function loadCachedWeather(): Promise<WeatherData | null> {
  return getSetting<WeatherData | null>(WEATHER_CACHE_KEY, null);
}

export async function fetchLiveWeather(loc?: {
  city: string;
  latitude: number;
  longitude: number;
}): Promise<WeatherData> {
  const target = loc ?? (await getSavedWeatherCity());
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${target.latitude}&longitude=${target.longitude}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m` +
    `&hourly=temperature_2m&forecast_days=2&timezone=auto`;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Weather HTTP ${res.status}`);
  const data = (await res.json()) as {
    current: {
      /** City-local time, e.g. "2027-04-10T13:15" */
      time: string;
      temperature_2m: number;
      relative_humidity_2m: number;
      apparent_temperature: number;
      weather_code: number;
      wind_speed_10m: number;
    };
    hourly: {
      time: string[];
      temperature_2m: number[];
    };
  };

  const cToF = (c: number) => Math.round((c * 9) / 5 + 32);
  // Match on the city's own hour; the device may be in another timezone
  const currentHour = data.current.time.slice(0, 13);
  const startIdx = Math.max(
    0,
    data.hourly.time.findIndex((iso) => iso.startsWith(currentHour)),
  );
  const hourly = data.hourly.time
    .slice(startIdx, startIdx + 4)
    .map((iso, i) => {
      const c =
        data.hourly.temperature_2m[startIdx + i] ?? data.current.temperature_2m;
      const h = Number(iso.slice(11, 13));
      const label = i === 0 ? "Now" : `${h % 12 || 12}${h >= 12 ? "p" : "a"}`;
      return { timeLabel: label, tempC: Math.round(c), tempF: cToF(c) };
    });

  const payload: WeatherData = {
    city: target.city,
    latitude: target.latitude,
    longitude: target.longitude,
    tempC: Math.round(data.current.temperature_2m),
    tempF: cToF(data.current.temperature_2m),
    feelsLikeF: cToF(data.current.apparent_temperature),
    humidity: Math.round(data.current.relative_humidity_2m),
    windMph: Math.round(data.current.wind_speed_10m * 0.621371),
    condition: wmoCodeToCondition(data.current.weather_code),
    hourly,
    updatedAt: Date.now(),
  };

  await setSetting(WEATHER_CACHE_KEY, payload);
  return payload;
}

// ======================= ANILIST UPCOMING ANIME =======================
export interface AnimeAiringItem {
  id: number;
  title: string;
  episode: number;
  airingAt: number; // unix seconds
  coverImage: string;
  siteUrl: string;
  format: string;
}

interface AnimeCache {
  items: AnimeAiringItem[];
  updatedAt: number;
}

const ANIME_CACHE_KEY = "api.animeCache";

export async function loadCachedAnime(): Promise<AnimeAiringItem[]> {
  const cache = await getSetting<AnimeCache | null>(ANIME_CACHE_KEY, null);
  return cache?.items ?? [];
}

export async function fetchUpcomingAnime(limit = 6): Promise<AnimeAiringItem[]> {
  const nowSec = Math.floor(Date.now() / 1000);
  const query = `
    query ($now: Int, $perPage: Int) {
      Page(page: 1, perPage: $perPage) {
        airingSchedules(airingAt_greater: $now, sort: TIME) {
          episode
          airingAt
          media {
            id
            format
            siteUrl
            isAdult
            title {
              english
              romaji
            }
            coverImage {
              medium
            }
          }
        }
      }
    }
  `;

  const res = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, variables: { now: nowSec, perPage: limit + 4 } }),
  });
  if (!res.ok) throw new Error(`AniList HTTP ${res.status}`);

  const json = (await res.json()) as {
    data?: {
      Page?: {
        airingSchedules?: {
          episode: number;
          airingAt: number;
          media: {
            id: number;
            format: string;
            siteUrl: string;
            isAdult: boolean;
            title: { english?: string | null; romaji: string };
            coverImage: { medium: string };
          };
        }[];
      };
    };
  };

  const raw = json.data?.Page?.airingSchedules ?? [];
  const seen = new Set<number>();
  const items: AnimeAiringItem[] = [];
  for (const row of raw) {
    if (row.media.isAdult || seen.has(row.media.id)) continue;
    seen.add(row.media.id);
    items.push({
      id: row.media.id,
      title: row.media.title.english || row.media.title.romaji,
      episode: row.episode,
      airingAt: row.airingAt,
      coverImage: row.media.coverImage.medium,
      siteUrl: row.media.siteUrl,
      format: row.media.format || "TV",
    });
    if (items.length >= limit) break;
  }

  await setSetting(ANIME_CACHE_KEY, { items, updatedAt: Date.now() });
  return items;
}

export function formatCountdown(airingAtSec: number): string {
  const diff = Math.max(0, airingAtSec - Math.floor(Date.now() / 1000));
  const d = Math.floor(diff / 86400);
  const h = Math.floor((diff % 86400) / 3600);
  const m = Math.floor((diff % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

// ======================= NOMINATIM GEOCODER =======================
/** Name and address in Japanese, or null when the place isn't found. */
export async function lookupJapanesePlace(
  query: string,
  cityHint: string,
): Promise<JapanesePlace | null> {
  const city = cityHint.split(/[·(,|/→]/)[0].trim();
  const params = new URLSearchParams({
    format: "jsonv2",
    limit: "1",
    countrycodes: "jp",
    addressdetails: "1",
    "accept-language": "ja",
    q: `${placeName(query)} ${city}`.trim(),
  });
  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?${params}`,
    { signal: AbortSignal.timeout(8000) },
  );
  if (!res.ok) throw new Error(`Address lookup failed (${res.status})`);
  const [hit] = (await res.json()) as Parameters<typeof toJapanesePlace>[0][];
  return hit ? toJapanesePlace(hit) : null;
}

export async function geocodePlace(
  query: string,
  cityHint: string,
  country = "JP",
): Promise<{ lat: number; lng: number; displayName: string } | null> {
  // "Tokyo · Asakusa & Akihabara" → "Tokyo": Nominatim needs a plain place name
  const city = cityHint.split(/[·(,|/→]/)[0].trim();
  const q = `${query.trim()} ${city}`.trim();
  if (!q) return null;
  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=${country.toLowerCase()}&q=${encodeURIComponent(q)}`,
    {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(6000),
    },
  );
  if (!res.ok) return null;
  const list = (await res.json()) as {
    lat: string;
    lon: string;
    display_name: string;
  }[];
  const hit = list[0];
  if (!hit) return null;
  return {
    lat: Number.parseFloat(hit.lat),
    lng: Number.parseFloat(hit.lon),
    displayName: hit.display_name,
  };
}

// ======================= AUTO-REFRESH FX RATES =======================
export async function refreshFxIfStale(
  maxAgeMs = 6 * 3_600_000,
): Promise<CachedRates | null> {
  const cached = await getSetting<CachedRates | null>("currency.ratesCache", null);
  if (cached && cached.source === "live" && Date.now() - cached.updatedAt < maxAgeMs) {
    return cached;
  }
  try {
    const live = await fetchLiveRates();
    await setSetting("currency.ratesCache", live);
    return live;
  } catch {
    return cached;
  }
}
