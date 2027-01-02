import { describe, expect, it } from "vitest";
import { activeTripId, tasksFor, blankTrip, JAPAN_ENTRY, missingEntries, tripDates, tripFile, tripIdOf } from "./trips";

const trip = (id: string, ...dates: string[]) => ({ id, days: dates.map((date) => ({ date })) });

describe("which trip counts now", () => {
  const today = "2027-03-10";
  it("is the one going on, then the next one, then the last one", () => {
    const now = trip("now", "2027-03-09", "2027-03-11");
    const next = trip("next", "2027-04-01");
    const later = trip("later", "2027-06-01");
    const old = trip("old", "2027-01-11", "2027-02-02");
    const older = trip("older", "2026-05-01");
    expect(activeTripId([later, old, next, now], today)).toBe("now");
    expect(activeTripId([later, old, next], today)).toBe("next");
    expect(activeTripId([older, old], today)).toBe("old");
  });
  it("prefers a dated trip ahead to one without dates, and that to one that's over", () => {
    const undated = trip("undated", "");
    expect(activeTripId([undated, trip("next", "2027-04-01")], today)).toBe("next");
    expect(activeTripId([trip("old", "2027-01-11"), undated], today)).toBe("undated");
    expect(activeTripId([], today)).toBeNull();
  });
});

it("reads the first and last date", () => {
  expect(tripDates([{ date: "2027-04-03" }, { date: "" }, { date: "2027-04-01" }])).toEqual({ start: "2027-04-01", end: "2027-04-03" });
  expect(tripDates([{ date: "" }])).toEqual({});
});

describe("trip files", () => {
  it("never gives a new trip the Japan trip's file", () => {
    expect(JAPAN_ENTRY.file).toBe("japan-trip.json");
    expect(tripFile("abc")).toBe("trip-abc.json");
    expect(tripIdOf("trip-abc.json")).toBe("abc");
    for (const other of ["japan-trip.json", "trips.json", "ticket-1.json", "invalid-trip-a.json"]) expect(tripIdOf(other)).toBeNull();
  });
  it("finds trips the list doesn't know, also deleted ones it does", () => {
    const list = [JAPAN_ENTRY, { ...JAPAN_ENTRY, id: "a", file: "trip-a.json", deletedAt: 5 }];
    expect(missingEntries(["trip-a.json", "trip-b.json"], list)).toEqual(["b"]);
  });
});

describe("a new trip", () => {
  it("has a day for every date", () => {
    const t = blankTrip({ name: " Paris ", country: "FR", currency: "EUR", timeZone: "Europe/Paris", start: "2027-02-27", end: "2027-03-02", budgetUsd: 900, rate: 0.9 });
    expect(t).toMatchObject({ version: 1, tripName: "Paris", currency: "EUR", timeZone: "Europe/Paris", country: "FR", jpyPerUsd: 0.9, totalBudgetUsd: 900, expenses: [] });
    expect(t.days.map((d) => [d.dayNumber, d.date, d.city])).toEqual([
      [1, "2027-02-27", "France"], [2, "2027-02-28", "France"], [3, "2027-03-01", "France"], [4, "2027-03-02", "France"],
    ]);
    expect(new Set(t.days.map((d) => d.id)).size).toBe(4);
  });
  it("can start without dates, and stops at a sensible length", () => {
    const base = { name: "X", country: "FR", currency: "EUR", timeZone: "Europe/Paris", budgetUsd: 0, rate: 1 };
    expect(blankTrip({ ...base, start: "", end: "" }).days).toEqual([]);
    expect(blankTrip({ ...base, start: "2027-03-02", end: "" }).days).toHaveLength(1);
    expect(blankTrip({ ...base, start: "2027-01-01", end: "2029-01-01" }).days).toHaveLength(120);
  });
});

describe("which trip a to-do belongs to", () => {
  const tasks = [{ id: "trip-Buy-a-pass" }, { id: "trip-t-abc-1-Book-Louvre" }, { id: "planner-1" }];
  const ids = ["japan", "t-abc-1"];
  it("keeps every to-do with Japan when it's the only trip", () => {
    expect(tasksFor(tasks, "japan", ["japan"], "japan")).toEqual(tasks);
  });
  it("splits imported ones by trip, and shows hand-made ones with the current trip", () => {
    expect(tasksFor(tasks, "japan", ids, "t-abc-1").map((t) => t.id)).toEqual(["trip-Buy-a-pass"]);
    expect(tasksFor(tasks, "t-abc-1", ids, "t-abc-1").map((t) => t.id)).toEqual(["trip-t-abc-1-Book-Louvre", "planner-1"]);
  });
});
