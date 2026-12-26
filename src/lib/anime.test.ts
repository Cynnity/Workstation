import { expect, it } from "vitest";
import { airedCount, justAired, mergeInfo, sortShows, unwatched } from "./anime";
import type { AnimeInfo, AnimeShow } from "@/types/anime";

const NOW = Date.UTC(2026, 11, 26, 12);
const sec = NOW / 1000;
const show = (id: string, seen = 0): AnimeShow => ({
  id, title: id, image: "", siteUrl: "", format: "TV", seen, addedAt: 0,
});
const airing = (episode: number, inSeconds: number): AnimeInfo => ({
  status: "RELEASING", episodes: 12, next: { episode, airingAt: sec + inSeconds },
});

it("counts episodes, also once a countdown runs out offline", () => {
  expect(airedCount(airing(5, 60), NOW)).toBe(4);
  expect(airedCount(airing(5, -60), NOW)).toBe(5);
  expect(airedCount({ status: "FINISHED", episodes: 28 }, NOW)).toBe(28);
  expect(airedCount({ status: "NOT_YET_RELEASED", episodes: null }, NOW)).toBe(0);
  expect(unwatched(show("a", 3), airing(5, 60), NOW)).toBe(1);
});

it("puts the soonest episode first, then shows left to watch", () => {
  const book = {
    late: airing(2, 900), soon: airing(2, 60),
    done: { status: "FINISHED", episodes: 12 }, left: { status: "FINISHED", episodes: 12 },
  };
  const shows = [show("done", 12), show("left"), show("late"), show("soon")];
  expect(sortShows(shows, book, NOW).map((s) => s.id)).toEqual(["soon", "late", "left", "done"]);
});

it("announces an episode once it airs, even after the schedule moved on", () => {
  const book = { a: mergeInfo(airing(5, -600), airing(6, 600_000), NOW) };
  expect(justAired([show("a", 4)], book, NOW)).toMatchObject([{ key: "anime-a-5", episode: 5 }]);
  expect(justAired([show("a", 5)], book, NOW)).toEqual([]);
  expect(justAired([show("a", 4)], { a: airing(5, 60) }, NOW)).toEqual([]);
  expect(justAired([show("a", 4)], { a: airing(5, -90_000) }, NOW)).toEqual([]);
});
