import { db, getSetting, setSetting } from "./db";
import { generatePkcePair, getRedirectUri } from "./pkce";
import { MUSIC_KINDS, type PinnedMusic } from "@/types/music";

export const SPOTIFY_AUTH_KEY = "spotify.auth";
export const SPOTIFY_PENDING_KEY = "spotify.pending";
const TOKEN_URL = "https://accounts.spotify.com/api/token";
const API = "https://api.spotify.com/v1";
/** Dropbox returns to the same address, so the two are told apart by this */
const STATE_PREFIX = "spotify.";
const SCOPES =
  "user-read-playback-state user-modify-playback-state playlist-read-private playlist-read-collaborative";

interface Auth {
  clientId: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

interface Pending {
  clientId: string;
  verifier: string;
  state: string;
}

export class SpotifyError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// ---------- links ----------

const KINDS = MUSIC_KINDS.join("|");
const LINK = new RegExp(
  `open\\.spotify\\.com/(?:intl-[a-z-]+/)?(?:embed/)?(${KINDS})/([A-Za-z0-9]{22})`,
);
const URI = new RegExp(`^spotify:(${KINDS}):([A-Za-z0-9]{22})$`);

/** The Spotify URI in a pasted link, or null when it isn't one. */
export function parseSpotifyLink(text: string): string | null {
  const match = text.trim().match(LINK) ?? text.trim().match(URI);
  return match ? `spotify:${match[1]}:${match[2]}` : null;
}

const pathOf = (uri: string) => uri.split(":").slice(1).join("/");
export const embedUrl = (uri: string) =>
  `https://open.spotify.com/embed/${pathOf(uri)}`;
export const webUrl = (uri: string) => `https://open.spotify.com/${pathOf(uri)}`;

/** Name and cover of a link; works without signing in. */
export async function describeLink(uri: string): Promise<PinnedMusic> {
  const res = await fetch(
    `https://open.spotify.com/oembed?url=${encodeURIComponent(webUrl(uri))}`,
  );
  if (res.status === 404) {
    throw new Error("Spotify doesn’t know that link. Private playlists can’t be added this way.");
  }
  if (!res.ok) throw new Error("Spotify didn’t answer. Try again in a moment.");
  const data = (await res.json()) as { title?: string; thumbnail_url?: string };
  return { id: uri, title: data.title || "Spotify", image: data.thumbnail_url };
}

// ---------- sign-in ----------

let connected = false;
const listeners = new Set<() => void>();
export const spotifyConnection = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  get: () => connected,
};

function setConnected(next: boolean): void {
  connected = next;
  for (const listener of listeners) listener();
}

void getSetting<Auth | null>(SPOTIFY_AUTH_KEY, null).then(
  (auth) => auth && setConnected(true),
  () => {},
);

interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
}

async function requestToken(
  params: Record<string, string>,
): Promise<TokenResponse> {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params).toString(),
  });
  if (!res.ok) throw new SpotifyError(res.status, "Spotify didn’t accept the sign-in.");
  return (await res.json()) as TokenResponse;
}

const saveAuth = (
  clientId: string,
  token: TokenResponse,
  previousRefreshToken = "",
) =>
  setSetting<Auth>(SPOTIFY_AUTH_KEY, {
    clientId,
    accessToken: token.access_token,
    // Spotify usually replaces it on every refresh
    refreshToken: token.refresh_token ?? previousRefreshToken,
    expiresAt: Date.now() + token.expires_in * 1000,
  });

export async function startSpotifySignIn(clientId: string): Promise<void> {
  const { verifier, challenge } = await generatePkcePair();
  const state = `${STATE_PREFIX}${crypto.randomUUID()}`;
  await setSetting<Pending>(SPOTIFY_PENDING_KEY, { clientId, verifier, state });
  const params = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: getRedirectUri(),
    scope: SCOPES,
    code_challenge: challenge,
    code_challenge_method: "S256",
    state,
  });
  window.location.assign(`https://accounts.spotify.com/authorize?${params}`);
}

/** Finishes a sign-in if Spotify just sent the browser back here. */
export async function completeSpotifySignIn(): Promise<boolean> {
  const params = new URLSearchParams(window.location.search);
  const state = params.get("state");
  if (!state?.startsWith(STATE_PREFIX)) return false;
  const code = params.get("code");
  // Codes are single-use, so clear the URL before anything can fail or re-run
  window.history.replaceState({}, document.title, import.meta.env.BASE_URL);

  const pending = await getSetting<Pending | null>(SPOTIFY_PENDING_KEY, null);
  await db.settings.delete(SPOTIFY_PENDING_KEY);
  if (!code) throw new Error("Spotify sign-in was cancelled.");
  if (!pending || pending.state !== state) {
    throw new Error("That sign-in was started somewhere else. Try Connect again here.");
  }
  await saveAuth(
    pending.clientId,
    await requestToken({
      grant_type: "authorization_code",
      code,
      client_id: pending.clientId,
      redirect_uri: getRedirectUri(),
      code_verifier: pending.verifier,
    }),
  );
  setConnected(true);
  return true;
}

export async function disconnectSpotify(): Promise<void> {
  await db.settings.delete(SPOTIFY_AUTH_KEY);
  setConnected(false);
}

async function renewToken(rejected?: string): Promise<string> {
  const auth = await getSetting<Auth | null>(SPOTIFY_AUTH_KEY, null);
  if (!auth) throw new SpotifyError(401, "Spotify isn’t connected.");
  const fresh = auth.expiresAt - Date.now() > 60_000;
  if (fresh && auth.accessToken !== rejected) return auth.accessToken;
  try {
    const token = await requestToken({
      grant_type: "refresh_token",
      refresh_token: auth.refreshToken,
      client_id: auth.clientId,
    });
    await saveAuth(auth.clientId, token, auth.refreshToken);
    return token.access_token;
  } catch (err) {
    if (err instanceof SpotifyError && err.status === 400) {
      await disconnectSpotify();
      throw new SpotifyError(401, "Spotify sign-in expired. Connect it again.");
    }
    throw err;
  }
}

/** A refresh token works once, so two windows must not renew at the same time. */
function getToken(rejected?: string): Promise<string> {
  if (!navigator.locks) return renewToken(rejected);
  return navigator.locks.request("spotify-token", () => renewToken(rejected));
}

// ---------- player ----------

async function call<T>(
  method: "GET" | "PUT" | "POST",
  path: string,
  body?: object,
): Promise<T | null> {
  const send = (token: string) =>
    fetch(`${API}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body && { "Content-Type": "application/json" }),
      },
      ...(body && { body: JSON.stringify(body) }),
    });
  let token = await getToken();
  let res = await send(token);
  if (res.status === 401) {
    token = await getToken(token);
    res = await send(token);
  }
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // Player commands may answer with something other than JSON
  }
  if (res.ok) return data as T | null;
  const reason = (data as { error?: { message?: string } } | null)?.error?.message;
  throw new SpotifyError(
    res.status,
    res.status === 429
      ? "Spotify wants a short break. Try again in a minute."
      : res.status === 403
        ? "Spotify didn’t allow that. It needs a Premium account."
        : reason || "Spotify didn’t answer. Try again in a moment.",
  );
}

export interface Playback {
  playing: boolean;
  title: string;
  by: string;
  image?: string;
  /** The largest version */
  cover?: string;
  url?: string;
  device: string;
  progressMs: number;
  durationMs: number;
  /** When `progressMs` was read */
  at: number;
}

interface Image {
  url: string;
}
interface PlayerResponse {
  is_playing: boolean;
  progress_ms: number | null;
  device?: { name: string };
  item: {
    name: string;
    duration_ms: number;
    artists?: { name: string }[];
    album?: { images: Image[] };
    show?: { name: string };
    images?: Image[];
    external_urls?: { spotify?: string };
  } | null;
}

export async function getPlayback(): Promise<Playback | null> {
  const data = await call<PlayerResponse>("GET", "/me/player?additional_types=track,episode");
  if (!data?.item) return null;
  const { item } = data;
  const images = item.album?.images ?? item.images ?? [];
  return {
    playing: data.is_playing,
    title: item.name,
    by: item.artists?.map((a) => a.name).join(", ") ?? item.show?.name ?? "",
    image: (images[1] ?? images[0])?.url,
    cover: images[0]?.url,
    url: item.external_urls?.spotify,
    device: data.device?.name ?? "",
    progressMs: data.progress_ms ?? 0,
    durationMs: item.duration_ms,
    at: Date.now(),
  };
}

export const pause = () => call("PUT", "/me/player/pause");
export const resume = () => call("PUT", "/me/player/play");
export const skip = (to: "next" | "previous") => call("POST", `/me/player/${to}`);

/**
 * Starts something on the device Spotify is open on. False when it isn't open
 * anywhere, so the caller can play it in the app instead.
 */
export async function startPlaying(uri: string): Promise<boolean> {
  const found = await call<{
    devices: { id: string | null; is_active: boolean; is_restricted: boolean }[];
  }>("GET", "/me/player/devices");
  const usable = (found?.devices ?? []).filter((d) => d.id && !d.is_restricted);
  const device = usable.find((d) => d.is_active) ?? usable[0];
  if (!device) return false;
  const single = /^spotify:(track|episode):/.test(uri);
  await call(
    "PUT",
    `/me/player/play?device_id=${encodeURIComponent(device.id!)}`,
    single ? { uris: [uri] } : { context_uri: uri },
  );
  return true;
}

export async function getMyPlaylists(): Promise<PinnedMusic[]> {
  const data = await call<{
    items: ({ uri: string; name: string; images: Image[] | null } | null)[];
  }>("GET", "/me/playlists?limit=50");
  return (data?.items ?? []).flatMap((p) =>
    p ? [{ id: p.uri, title: p.name, image: p.images?.[0]?.url }] : [],
  );
}
