import type { DeadlockAssets, DeadlockPlayer, Match } from "@/types/games";

// The open community API that Statlocker is built on too. No key or account.
const API = "https://api.deadlock-api.com/v1";
const RANKED = 4;
const PLAYED_MODES = [1, RANKED, 8];
/** Steam's long profile numbers start here */
const STEAM_BASE = 76_561_197_960_265_728n;

export class DeadlockError extends Error {}

async function ask<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, { signal: AbortSignal.timeout?.(25_000) });
  if (res.status === 429 || res.status === 503) {
    throw new DeadlockError("The stats service is busy. Try again in a minute.");
  }
  if (!res.ok) throw new DeadlockError(`The stats service answered with an error (${res.status}).`);
  return (await res.json()) as T;
}

/** The account in a pasted number, Steam profile or Statlocker address. */
export function parseAccount(text: string): number | null {
  const digits = /^\d+$/.test(text.trim())
    ? text.trim()
    : /(?:profiles?|players?)\/(\d+)/i.exec(text)?.[1];
  if (!digits || digits.length > 20) return null;
  const long = BigInt(digits);
  const short = long >= STEAM_BASE ? long - STEAM_BASE : long;
  return short > 0n && short < 4_294_967_296n ? Number(short) : null;
}

interface RawPlayer {
  account_id: number;
  personaname: string;
  avatarfull: string;
  matches_played_last_30d?: number;
}
export type FoundPlayer = DeadlockPlayer & { recent: number };

const toPlayer = (p: RawPlayer): FoundPlayer => ({
  id: p.account_id,
  name: p.personaname,
  avatar: p.avatarfull,
  recent: p.matches_played_last_30d ?? 0,
});

export async function findPlayers(text: string): Promise<FoundPlayer[]> {
  const id = parseAccount(text);
  if (id !== null) {
    const known = await ask<RawPlayer[]>(`/players/steam?account_ids=${id}`);
    if (known.length > 0) return known.map(toPlayer);
    return [{ id, name: `Player ${id}`, avatar: "", recent: 0 }];
  }
  const name = /steamcommunity\.com\/id\/([^/?#]+)/i.exec(text)?.[1] ?? text.trim();
  const found = await ask<RawPlayer[]>(
    `/players/steam-search?limit=12&search_query=${encodeURIComponent(name)}`,
  );
  return found.slice(0, 12).map(toPlayer);
}

export interface RawMatch {
  match_id: number;
  hero_id: number;
  start_time: number;
  match_duration_s: number;
  match_mode: number;
  player_team: number;
  player_kills: number;
  player_deaths: number;
  player_assists: number;
  net_worth: number;
  match_result: number;
  player_match_outcome: number;
  ranked_display_badge?: number | null;
  ranked_delta?: number | null;
}

/** 0: from before outcomes were recorded, 1: win, 2 to 4: loss, 5: not scored */
function didWin(m: RawMatch): boolean | null {
  if (m.player_match_outcome === 0) return m.match_result === m.player_team;
  return m.player_match_outcome === 5 ? null : m.player_match_outcome === 1;
}

/** Newest first, without tutorials, bots and private lobbies. */
export function toMatches(raw: RawMatch[]): Match[] {
  return raw
    .filter((m) => PLAYED_MODES.includes(m.match_mode))
    .map((m) => ({
      id: m.match_id,
      hero: m.hero_id,
      start: m.start_time * 1000,
      seconds: m.match_duration_s,
      kills: m.player_kills,
      deaths: m.player_deaths,
      assists: m.player_assists,
      souls: m.net_worth,
      won: didWin(m),
      ranked: m.match_mode === RANKED,
      badge: m.ranked_display_badge ?? 0,
      delta: m.ranked_delta ?? 0,
    }))
    .sort((a, b) => b.start - a.start);
}

export async function fetchMatches(id: number): Promise<Match[]> {
  return toMatches(await ask<RawMatch[]>(`/players/${id}/match-history`));
}

export async function fetchBadge(id: number): Promise<number> {
  return (await ask<{ badge: number }>(`/players/${id}/rank`)).badge;
}

export async function fetchDeadlockAssets(): Promise<DeadlockAssets> {
  const [heroes, ranks] = await Promise.all([
    ask<{ id: number; name: string; images: Record<string, string | null> }[]>("/assets/heroes"),
    ask<{ tier: number; name: string }[]>("/assets/ranks"),
  ]);
  return {
    heroes: Object.fromEntries(
      heroes.map((h) => [
        h.id,
        { name: h.name, icon: h.images.icon_image_small_webp ?? h.images.icon_image_small ?? "" },
      ]),
    ),
    ranks: Object.fromEntries(ranks.map((r) => [r.tier, r.name])),
    fetchedAt: Date.now(),
  };
}

// ---------- numbers ----------

export const badgeImage = (badge: number) =>
  `${API}/assets/ranks/${Math.floor(badge / 10)}/${badge % 10}/image?format=webp`;

export function badgeLabel(badge: number, ranks: Record<string, string>): string {
  if (!badge) return "Unranked";
  return `${ranks[Math.floor(badge / 10)] ?? `Rank ${Math.floor(badge / 10)}`} ${badge % 10}`;
}

const STEPS = 6;
/** Badges as evenly spaced steps, for a chart. */
export const badgeStep = (badge: number) => (Math.floor(badge / 10) - 1) * STEPS + (badge % 10) - 1;

export const kda = (m: Pick<Match, "kills" | "deaths" | "assists">) =>
  (m.kills + m.assists) / Math.max(1, m.deaths);

export interface PlayRecord {
  played: number;
  wins: number;
  losses: number;
  /** 0 to 100, null without a scored match */
  winRate: number | null;
  kda: number;
}

export function recordOf(matches: Match[]): PlayRecord {
  const wins = matches.filter((m) => m.won === true).length;
  const losses = matches.filter((m) => m.won === false).length;
  const sum = (key: "kills" | "deaths" | "assists") => matches.reduce((s, m) => s + m[key], 0);
  return {
    played: matches.length,
    wins,
    losses,
    winRate: wins + losses > 0 ? Math.round((wins / (wins + losses)) * 100) : null,
    kda: kda({ kills: sum("kills"), deaths: sum("deaths"), assists: sum("assists") }),
  };
}

/** Wins or losses in a row up to now. */
export function currentStreak(matches: Match[]): { won: boolean; count: number } | null {
  const scored = matches.filter((m) => m.won !== null);
  if (scored.length === 0) return null;
  const won = scored[0].won === true;
  const end = scored.findIndex((m) => m.won !== won);
  return { won, count: end === -1 ? scored.length : end };
}

export function byHero(matches: Match[]): ({ hero: number } & PlayRecord)[] {
  const groups = new Map<number, Match[]>();
  for (const m of matches) {
    const list = groups.get(m.hero);
    if (list) list.push(m);
    else groups.set(m.hero, [m]);
  }
  return [...groups]
    .map(([hero, list]) => ({ hero, ...recordOf(list) }))
    .sort((a, b) => b.played - a.played || b.wins - a.wins);
}

/** Oldest first, only matches that showed a rank. */
export function rankHistory(matches: Match[], limit = 60): Match[] {
  return matches.filter((m) => m.badge > 0).slice(0, limit).reverse();
}

export const profileUrl = (id: number) => `https://statlocker.gg/profile/${id}`;
export const matchUrl = (id: number) => `https://statlocker.gg/match/${id}`;
