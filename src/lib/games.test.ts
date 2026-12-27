import { describe, expect, it } from "vitest";
import {
  badgeLabel, badgeStep, byHero, currentStreak, parseAccount, rankHistory, recordOf, toMatches, type RawMatch,
} from "./deadlock";
import { discount, sortGames } from "./games";
import type { Game } from "@/types/games";

const raw = (patch: Partial<RawMatch>): RawMatch => ({
  match_id: 1, hero_id: 6, start_time: 100, match_duration_s: 1800, match_mode: 4, player_team: 0,
  player_kills: 10, player_deaths: 5, player_assists: 10, net_worth: 40_000, match_result: 0,
  player_match_outcome: 1, ranked_display_badge: 73, ranked_delta: 350, ...patch,
});

describe("Deadlock", () => {
  it("finds the account in whatever is pasted", () => {
    expect(parseAccount(" 123456789 ")).toBe(123456789);
    expect(parseAccount("https://statlocker.gg/profile/123456789/matches")).toBe(123456789);
    expect(parseAccount("https://steamcommunity.com/profiles/76561198083722517/")).toBe(123456789);
    expect(parseAccount("https://steamcommunity.com/id/someone")).toBeNull();
    expect(parseAccount("Player 123")).toBeNull();
    expect(parseAccount("0")).toBeNull();
  });

  it("reads results, also from before outcomes were recorded", () => {
    const matches = toMatches([
      raw({ match_id: 1, start_time: 1, player_match_outcome: 0, match_result: 1, player_team: 1 }),
      raw({ match_id: 2, start_time: 2, player_match_outcome: 0, match_result: 0, player_team: 1 }),
      raw({ match_id: 3, start_time: 3, player_match_outcome: 5 }),
      raw({ match_id: 4, start_time: 4, player_match_outcome: 3 }),
      raw({ match_id: 5, start_time: 5, match_mode: 3 }),
      raw({ match_id: 6, start_time: 6, hero_id: 1, ranked_display_badge: null, ranked_delta: null }),
    ]);
    expect(matches.map((m) => [m.id, m.won])).toEqual([[6, true], [4, false], [3, null], [2, false], [1, true]]);
    expect(recordOf(matches)).toMatchObject({ played: 5, wins: 2, losses: 2, winRate: 50, kda: 4 });
    expect(currentStreak(matches)).toEqual({ won: true, count: 1 });
    expect(currentStreak(matches.slice(1))).toEqual({ won: false, count: 2 });
    expect(byHero(matches).map((h) => [h.hero, h.played])).toEqual([[6, 4], [1, 1]]);
    expect(rankHistory(matches).map((m) => m.id)).toEqual([1, 2, 3, 4]);
    expect(recordOf([]).winRate).toBeNull();
  });

  it("names and spaces ranks", () => {
    expect(badgeLabel(73, { 7: "Emissary" })).toBe("Emissary 3");
    expect(badgeLabel(0, {})).toBe("Unranked");
    expect(badgeStep(81) - badgeStep(76)).toBe(1);
  });
});

it("puts wanted games on sale first", () => {
  const game = (id: string, status: Game["status"], addedAt: number): Game => ({ id, title: id, status, addedAt, priceId: id });
  const price = (now: number, normal: number) => ({ price: now, normal, lowest: 1, url: "" });
  const prices = { a: price(20, 20), b: price(5, 20), c: price(19, 20), d: price(1, 20) };
  expect(discount(prices.c)).toBe(0);
  expect(discount(undefined)).toBe(0);
  const sorted = sortGames([game("a", "want", 1), game("b", "want", 2), game("c", "want", 3), game("d", "finished", 4)], prices);
  expect(sorted.map((g) => g.id)).toEqual(["b", "d", "c", "a"]);
});
