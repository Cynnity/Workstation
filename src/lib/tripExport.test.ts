import { describe, expect, it } from "vitest";
import { buildTripFile, type TripFileTask } from "./tripExport";
import { keepProgress, mergeBookings, mergeNotes } from "./tripEdits";
import { mergeExpenses } from "./tripExpenses";
import { createStarterJapanTrip, parseTripTxt } from "./tripParser";
import type { JapanTripState } from "@/types/trip";

const trip: JapanTripState = {
  version: 1,
  tripName: "Spring | trip",
  totalBudgetUsd: 3000,
  categoryBudgets: { Hotel: 900, Food: 612.5, Emergency: 0 },
  jpyPerUsd: 150,
  days: [
    {
      id: "d1", dayNumber: 1, date: "2030-04-01", city: "Tokyo · Ueno", color: "#e07a8f",
      stops: [
        { id: "s1", time: "09:30", title: "Park | zoo", category: "Activity", costJpy: 1600, lat: 35.7141, lng: 139.77410000000002, notes: "Line one\nLine two", visited: true, nameJa: "公園", addressJa: "東京都\n台東区" },
        { id: "s2", time: "", title: "Meet at 9:30", category: "Food", costJpy: 0, lat: 35, lng: 139, visited: false },
      ],
      lastTrain: { time: "00:12", from: "Ueno", notes: "Platform 2" },
    },
    { id: "d2", dayNumber: 2, date: "2030-04-02", city: "Kyoto", color: "#5fa8c9", stops: [] },
  ],
  bookings: [
    { id: "b1", type: "Hotel", title: "Inn", confirmation: "TEST1", date: "2030-04-01", time: "15:00", endDate: "2030-04-03", notes: "Two\nlines", nameJa: "宿", addressJa: "京都市", tickets: ["t1"], url: "https://example.com/t" },
    { id: "b2", type: "Train", title: "To Kyoto | fast", confirmation: "", date: "2030-04-02", time: "10:00", seat: "Car 5, seat 1E", pending: true },
  ],
  packing: [{ id: "p1", group: "Tech", text: "Charger", packed: true }],
  notes: "Rules\n- Carry cash | coins\n- Be early\n\nIdeas\n- Garden",
  expenses: [
    { id: "jpx-1a", date: "2030-04-01", title: "Snack | tea", category: "Food", amountJpy: 800, dayId: "d1", createdAt: 3 },
    { id: "jpx-file-flight", date: "2030-01-05", title: "Flight", category: "Transit", amountJpy: 75075, amountUsd: 500.5, createdAt: 2 },
    { id: "jpx-file-pass", date: "", title: "Pass", category: "Emergency", amountJpy: 3000, createdAt: 1 },
  ],
  updatedAt: 0,
};

const task = (patch: Partial<TripFileTask>): TripFileTask => ({
  id: "trip-Buy-pass", title: "Buy pass", date: "2030-03-01", time: "09:00", tag: "Travel", note: "", ...patch,
});

/** What the app keeps after importing the file with Replace */
function importAgain(state: JapanTripState, text: string) {
  const file = parseTripTxt(text);
  return {
    file,
    after: {
      ...state,
      tripName: file.tripName,
      totalBudgetUsd: file.budgetUsd,
      categoryBudgets: { ...state.categoryBudgets, ...file.categoryBudgets },
      days: keepProgress(state.days, file.days),
      bookings: mergeBookings(state.bookings ?? [], file.bookings),
      expenses: mergeExpenses(state.expenses, file.expenses, state.jpyPerUsd),
      notes: mergeNotes(state.notes ?? "", file.notes),
      newPacking: file.packing.filter((p) => !state.packing?.some((x) => x.text === p.text)),
    },
  };
}

describe("trip file export", () => {
  it("changes nothing when it's imported again without edits", () => {
    const { file, after } = importAgain(trip, buildTripFile(trip, []));
    expect(file.warnings).toEqual([]);
    expect(after.categoryBudgets).toEqual(trip.categoryBudgets);
    expect(after.totalBudgetUsd).toBe(3000);
    expect(after.expenses).toEqual(trip.expenses);
    expect(after.notes).toBe(trip.notes);
    expect(after.newPacking).toEqual([]);
    // Only the "|" that separates the fields can't be kept
    expect(after.tripName).toBe("Spring | trip");
    expect(after.bookings).toEqual([trip.bookings![0], { ...trip.bookings![1], title: "To Kyoto / fast" }]);
    const plain = (days: JapanTripState["days"]) =>
      days.map((d) => ({ ...d, id: "", stops: d.stops.map((s) => ({ ...s, id: "", title: s.title.replace("|", "/"), lng: +s.lng.toFixed(6), notes: s.notes })) }));
    expect(plain(after.days)).toEqual(plain(trip.days));
  });

  it("brings edits back in", () => {
    const text = buildTripFile(trip, []).replace("Meet at 9:30", "Breakfast").replace("| TEST1 |", "| TEST2 |").replace("$500.5", "$450");
    const { after } = importAgain(trip, text);
    expect(after.days[0].stops[1].title).toBe("Breakfast");
    expect(after.bookings[0]).toMatchObject({ id: "b1", confirmation: "TEST2", tickets: ["t1"] });
    expect(after.expenses.map((e) => e.amountUsd)).toEqual([undefined, 450, undefined]);
  });

  it("keeps the to-dos' ids, so importing doesn't add them twice", () => {
    const { tasks } = parseTripTxt(buildTripFile(trip, [task({ note: "Window 3\n\nBring **passport**" })]));
    expect(tasks).toEqual([
      { id: "trip-Buy-pass", title: "Buy pass", date: "2030-03-01", time: "09:00", details: "Window 3 Bring passport" },
    ]);
  });

  it("lists what an import would add twice as a comment", () => {
    const text = buildTripFile({ ...trip, notes: "- No heading\n\nEmpty heading" }, [
      task({ id: "pla-1", title: "Added by hand" }),
      task({ id: "pla-2", title: "Homework", tag: "School" }),
    ]);
    const file = parseTripTxt(text);
    expect(file.tasks).toEqual([]);
    expect(file.notes).toBe("");
    expect(text).toMatch(/^# .*Added by hand/m);
    expect(text).toMatch(/^# .*No heading/m);
    expect(text).toMatch(/^# .*Empty heading/m);
    expect(text).not.toContain("Homework");
  });

  it("reads back the starter trip", () => {
    const starter = createStarterJapanTrip();
    const file = parseTripTxt(buildTripFile(starter, []));
    expect(file.totalStops).toBe(14);
    expect(file.warnings).toEqual([]);
  });
});
