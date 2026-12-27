import { expect, it } from "vitest";
import { getYearRecap, longestRun, recapYear, type RecapData } from "./yearRecap";

const none: RecapData = {
  tasks: [], journal: [], expenses: [], categories: [], history: [], habits: [],
  activity: {}, games: [], matches: [], heroes: {}, cards: [],
};

it("looks back at last year during January", () => {
  expect(recapYear("2027-01-31")).toBe(2026);
  expect(recapYear("2027-02-01")).toBe(2027);
  expect(recapYear("2026-12-26")).toBe(2026);
});

it("counts days in a row, also over the end of a month", () => {
  expect(longestRun(["2026-03-01", "2026-02-28", "2026-02-27", "2026-05-01"])).toBe(3);
  expect(longestRun([])).toBe(0);
});

it("shows only what was used, and only that year", () => {
  expect(getYearRecap(2026, none)).toEqual([]);
  const slides = getYearRecap(2026, {
    ...none,
    habits: [{ id: "h", name: "Read", weekdays: [], done: { "2026-12-01": true, "2025-12-01": true }, createdAt: 0 }],
    categories: [{ id: "food", name: "Food", limit: 1, color: "" }],
    expenses: [
      { id: "1", monthKey: "2026-12", amount: 12, merchant: "Ramen", categoryId: "food", date: "2026-12-02", createdAt: 0 },
      { id: "2", monthKey: "2025-12", amount: 99, merchant: "Ramen", categoryId: "food", date: "2025-12-02", createdAt: 0 },
    ],
    games: [{ id: "g", title: "Hades", status: "finished", addedAt: 0, finishedOn: "2026-05-01", rating: 5 }],
  });
  expect(slides.map((s) => [s.topic, s.value])).toEqual([["habits", 1], ["money", 12], ["games", 1]]);
  expect(slides[2].details).toEqual(["Your favorite: Hades"]);
});
