import { describe, expect, it } from "vitest";
import { buildTasksIcs, tripDatesAt } from "./taskIcs";
import { lastTrainAt, starterPacking } from "./travel";
import { buildTripFile } from "./tripExport";
import { buildTripIcs } from "./tripIcs";
import { buildPrompt, GEMINI_PROMPT_TEMPLATE, parseTripTxt } from "./tripParser";
import { placeOf } from "./tripPlace";
import type { TripState } from "../types/trip";

const france = placeOf({ country: "FR" });
const japan = placeOf({});
const file = `TRIP: Paris
DAY 1 | 2027-07-10 | Paris
09:00 | Louvre | Sightseeing | 22.50 | 48.8606,2.3376 | Book ahead
13:00 | Bistro | Food | 1,018.25 | |
EXPENSE | 2027-07-10 | Museum pass | Sightseeing | 62.40
EXPENSE | 2027-07-01 | Flight | Transit | $480.20`;

const parsed = parseTripTxt(file, france);
const trip: TripState = {
  version: 1, tripName: "Paris", country: "FR", currency: "EUR", timeZone: "Europe/Paris",
  totalBudgetUsd: 900, jpyPerUsd: 0.9, days: parsed.days, expenses: [], updatedAt: 0,
};

describe("a trip outside Japan", () => {
  it("reads cents, and never guesses a place in Japan", () => {
    expect(parsed.days[0].stops.map((s) => [s.costJpy, s.lat, s.lng])).toEqual([[22.5, 48.8606, 2.3376], [1018.25, 0, 0]]);
    expect(parsed.expenses).toMatchObject([{ amountJpy: 62.4 }, { amountUsd: 480.2 }]);
    expect(parsed.warnings).toEqual(["No map position for Bistro."]);
  });
  it("comes back the same from its own export", () => {
    const again = parseTripTxt(buildTripFile(trip, []), france);
    const plain = (days: typeof parsed.days) => days.map((d) => d.stops.map(({ id: _, ...s }) => s));
    expect(plain(again.days)).toEqual(plain(parsed.days));
    expect(again.warnings).toEqual(parsed.warnings);
  });
  it("puts its own times in the calendar", () => {
    const ics = buildTripIcs(trip);
    expect(ics).toContain("DTSTART:20270710T070000Z");
    expect(ics).toContain("€22.50");
    expect(ics).not.toMatch(/Tokyo|¥|query=0,0/);
  });
  it("counts a to-do's time and the last way back in its time zone", () => {
    const range = tripDatesAt(trip.days, france);
    expect(range).toEqual({ from: "2027-07-10", to: "2027-07-10", timeZone: "Europe/Paris" });
    const task = { id: "t", title: "Ticket", date: "2027-07-10", time: "10:00", tag: "Travel", status: "To Do", excerpt: "" };
    expect(buildTasksIcs([task as never], {}, range)).toContain("DTSTART:20270710T080000Z");
    const day = { ...trip.days[0], lastTrain: { time: "00:30", from: "Opéra" } };
    expect(new Date(lastTrainAt(day, "Europe/Paris")!).toISOString()).toBe("2027-07-10T22:30:00.000Z");
  });
  it("asks for its own money and packs without yen", () => {
    const prompt = buildPrompt(france);
    expect(prompt).toContain("EUR");
    expect(prompt).not.toMatch(/japan|yen|JPY|Tokyo/i);
    expect(JSON.stringify(starterPacking(france))).not.toMatch(/japan|yen|suica/i);
  });
});

it("leaves everything about Japan as it was", () => {
  expect(buildPrompt(japan)).toBe(GEMINI_PROMPT_TEMPLATE);
  expect(JSON.stringify(starterPacking(japan))).toContain("Some cash in yen");
  expect(parseTripTxt("DAY 1 | 2027-01-12 | Tokyo\n09:00 | Senso-ji Temple | Sightseeing | 1,234.6 | |").days[0].stops[0]).toMatchObject({ lat: 35.7148 });
});
