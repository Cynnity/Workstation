import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db, getSetting, setSetting } from "./db";
import {
  SPOTIFY_AUTH_KEY,
  SPOTIFY_PENDING_KEY,
  completeSpotifySignIn,
  embedUrl,
  getPlayback,
  parseSpotifyLink,
  startPlaying,
} from "./spotify";

const ID = "37i9dQZF1DXcBWIGoYBM5M";
const json = (body: unknown, status = 200) =>
  new Response(body === null ? null : JSON.stringify(body), { status });

function answer(...replies: Response[]) {
  const mock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
  for (const reply of replies) mock.mockResolvedValueOnce(reply);
  vi.stubGlobal("fetch", mock);
  return mock;
}

function atAddress(search: string) {
  const replaceState = vi.fn();
  vi.stubGlobal("window", {
    location: { search, origin: "https://cynnity.github.io" },
    history: { replaceState },
  });
  vi.stubGlobal("document", { title: "" });
  return replaceState;
}

beforeEach(() => db.settings.clear());
afterEach(() => vi.unstubAllGlobals());

it("reads links in every form Spotify shares them", () => {
  const uri = `spotify:playlist:${ID}`;
  expect(parseSpotifyLink(`https://open.spotify.com/playlist/${ID}?si=abc`)).toBe(uri);
  expect(parseSpotifyLink(`https://open.spotify.com/intl-de/playlist/${ID}`)).toBe(uri);
  expect(parseSpotifyLink(` ${uri} `)).toBe(uri);
  expect(parseSpotifyLink("https://example.com/playlist/1")).toBeNull();
  expect(embedUrl(uri)).toBe(`https://open.spotify.com/embed/playlist/${ID}`);
});

describe("sign-in", () => {
  it("leaves a Dropbox sign-in alone", async () => {
    const replaceState = atAddress("?code=x&state=0b1c");
    expect(await completeSpotifySignIn()).toBe(false);
    expect(replaceState).not.toHaveBeenCalled();
  });

  it("trades the code for tokens, only for the sign-in started here", async () => {
    atAddress("?code=x&state=spotify.1");
    await setSetting(SPOTIFY_PENDING_KEY, { clientId: "c", verifier: "v", state: "spotify.1" });
    const fetched = answer(json({ access_token: "a", refresh_token: "r", expires_in: 3600 }));
    expect(await completeSpotifySignIn()).toBe(true);
    expect(String(fetched.mock.calls[0][1]?.body)).toContain("code_verifier=v");
    expect(await getSetting(SPOTIFY_AUTH_KEY, null)).toMatchObject({ accessToken: "a", refreshToken: "r" });

    atAddress("?code=x&state=spotify.other");
    await expect(completeSpotifySignIn()).rejects.toThrow(/somewhere else/);
  });
});

describe("player", () => {
  const signIn = (expiresAt = Date.now() + 3_600_000) =>
    setSetting(SPOTIFY_AUTH_KEY, { clientId: "c", accessToken: "old", refreshToken: "r1", expiresAt });

  it("renews an expired token and keeps the replacement", async () => {
    await signIn(0);
    const fetched = answer(
      json({ access_token: "new", refresh_token: "r2", expires_in: 3600 }),
      json(null, 204),
    );
    expect(await getPlayback()).toBeNull();
    expect(fetched.mock.calls[1][1]?.headers).toMatchObject({ Authorization: "Bearer new" });
    expect(await getSetting(SPOTIFY_AUTH_KEY, null)).toMatchObject({ refreshToken: "r2" });
  });

  it("signs out when Spotify no longer accepts the renewal", async () => {
    await signIn(0);
    answer(json({ error: "invalid_grant" }, 400));
    await expect(getPlayback()).rejects.toThrow(/Connect it again/);
    expect(await getSetting(SPOTIFY_AUTH_KEY, null)).toBeNull();
  });

  it("plays on an open device, or says there is none", async () => {
    await signIn();
    answer(json({ devices: [] }));
    expect(await startPlaying(`spotify:playlist:${ID}`)).toBe(false);
    const fetched = answer(
      json({ devices: [{ id: "phone", is_active: false, is_restricted: false }] }),
      json(null, 204),
    );
    expect(await startPlaying(`spotify:track:${ID}`)).toBe(true);
    expect(fetched.mock.calls[1][0]).toContain("device_id=phone");
    expect(fetched.mock.calls[1][1]?.body).toBe(JSON.stringify({ uris: [`spotify:track:${ID}`] }));
  });
});
