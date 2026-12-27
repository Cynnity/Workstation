import { describe, expect, it } from "vitest";
import { MAX_OFFLINE_TILES, offlineTiles, tileAt } from "./mapTiles";
import { mapCacheKey, offlineAreaKey } from "./offlineMap";
import { removeById } from "./removeById";
import { keepProgress, mergeBookings, mergeNotes, sortBookings, updateTripStop } from "./tripEdits";
import { buildTripIcs, canExportTripIcs } from "./tripIcs";
import type { JapanTripState, TripBooking, TripDay } from "@/types/trip";

const stop = (id: string) => ({
  id,
  time: "",
  title: id,
  category: "Food" as const,
  costJpy: 0,
  lat: 35.68,
  lng: 139.76,
  visited: true,
});
const days: TripDay[] = [
  { id: "d1", dayNumber: 1, date: "", city: "Tokyo", color: "", stops: [stop("a"), stop("b")] },
  { id: "d2", dayNumber: 2, date: "", city: "Kyoto", color: "", stops: [stop("c")] },
];
const ids = (list: TripDay[]) => list.map((d) => d.stops.map((s) => s.id).join(""));

describe("updateTripStop", () => {
  it("edits in place and keeps the visited mark", () => {
    const next = updateTripStop(days, "d1", "a", { title: "New" });
    expect(next[0].stops[0]).toMatchObject({ title: "New", visited: true });
    expect(ids(next)).toEqual(["ab", "c"]);
  });

  it("moves to another day, or stays if that day is gone", () => {
    expect(ids(updateTripStop(days, "d1", "a", {}, "d2"))).toEqual(["b", "ca"]);
    expect(ids(updateTripStop(days, "d1", "a", {}, "nope"))).toEqual(["ab", "c"]);
  });
});

describe("removeById", () => {
  it("restores to the same place, once", () => {
    const list = [{ id: "1" }, { id: "2" }, { id: "3" }];
    const { rest, restore } = removeById(list, "2");
    expect(rest).toHaveLength(2);
    expect(restore(rest)).toEqual(list);
    expect(restore(list)).toBe(list);
  });
});

describe("bookings", () => {
  const booking = (patch: Partial<TripBooking>): TripBooking => ({
    id: "x",
    type: "Hotel",
    title: "Hotel",
    confirmation: "",
    date: "",
    time: "",
    ...patch,
  });

  it("sort by date and time, undated last", () => {
    const sorted = sortBookings([
      booking({ id: "none" }),
      booking({ id: "late", date: "2026-04-02", time: "18:00" }),
      booking({ id: "early", date: "2026-04-02", time: "09:00" }),
    ]);
    expect(sorted.map((b) => b.id)).toEqual(["early", "late", "none"]);
  });

  it("keep connecting flights in order across the date line", () => {
    const flight = (id: string, title: string, time: string) =>
      booking({ id, type: "Flight", title, date: "2028-05-22", time });
    const home = flight("2", "AB2 Seattle (SEA) to Denver (DEN)", "14:05");
    const over = flight("1", "AB1 Tokyo Narita (NRT) to Seattle (SEA)", "17:30");
    expect(sortBookings([home, over]).map((b) => b.id)).toEqual(["1", "2"]);
    const late = flight("3", "AB3 Denver DEN to Miami MIA", "20:00");
    expect(sortBookings([late, home]).map((b) => b.id)).toEqual(["2", "3"]);
  });

  it("update when imported again, without losing what was typed in", () => {
    const now = [
      booking({ id: "a", type: "Flight", title: "AB1 Denver (DEN) to Tokyo (NRT)", date: "2028-05-02", time: "09:00", confirmation: "ABC" }),
      booking({ id: "b", title: "Inn", date: "2028-05-03", confirmation: "typed", notes: "old" }),
    ];
    const next = mergeBookings(now, [
      booking({ id: "x", type: "Flight", title: "AB7 Denver (DEN) to Tokyo (NRT)", date: "2028-05-02", time: "08:30", confirmation: "" }),
      booking({ id: "y", title: "inn", date: "2028-05-03", confirmation: "", notes: "By 6 PM" }),
      booking({ id: "z", title: "Other", date: "2028-05-04" }),
    ]);
    expect(next.map((b) => [b.id, b.time, b.confirmation, b.notes])).toEqual([
      ["a", "08:30", "ABC", undefined],
      ["b", "", "typed", "By 6 PM"],
      ["z", "", "", undefined],
    ]);
  });

  it("merge notes under their heading", () => {
    const merged = mergeNotes("Rules\n- One\n\nMine", "Rules\n- One\n- Two\n\nIdeas\n- Three");
    expect(merged).toBe("Rules\n- One\n- Two\n\nMine\n\nIdeas\n- Three");
    expect(mergeNotes(merged, "Rules\n- Two")).toBe(merged);
  });

  it("export as all-day events with an exclusive end date", () => {
    const trip: JapanTripState = {
      version: 1,
      tripName: "Japan",
      totalBudgetUsd: 0,
      jpyPerUsd: 150,
      days: [],
      expenses: [],
      updatedAt: 0,
      bookings: [
        booking({ date: "2026-04-02", endDate: "2026-04-05", confirmation: "ABC", time: "15:00" }),
      ],
    };
    expect(canExportTripIcs(trip)).toBe(true);
    const ics = buildTripIcs(trip);
    expect(ics).toContain("DTSTART;VALUE=DATE:20260402");
    expect(ics).toContain("DTEND;VALUE=DATE:20260406");
    expect(ics).toContain("SUMMARY:15:00 Hotel");
    expect(ics).toContain("Confirmation: ABC");
    expect(canExportTripIcs({ ...trip, bookings: undefined })).toBe(false);
  });
});

describe("calendar times", () => {
  it("only pins a time to Japan when there is one and it is there", () => {
    const at = (id: string, time: string, lat: number, lng: number) => ({ ...stop(id), time, lat, lng });
    const ics = buildTripIcs({
      version: 1, tripName: "Japan", totalBudgetUsd: 0, jpyPerUsd: 150, expenses: [], updatedAt: 0,
      days: [{
        id: "d", dayNumber: 1, date: "2028-05-02", city: "", color: "",
        stops: [at("museum", "10:30", 35.6, 139.7), at("walk", "", 35.6, 139.7), at("takeoff", "06:40", 39.8, -104.7)],
      }],
    });
    expect(ics).toContain("DTSTART;TZID=Asia/Tokyo:20280502T103000");
    expect(ics.match(/DTSTART;VALUE=DATE:20280502/g)).toHaveLength(2);
    expect(ics).toContain("SUMMARY:06:40 takeoff");
  });
});

describe("offline map", () => {
  it("finds the tile for a place", () => {
    // Tokyo Station, checked against the standard slippy-map formula
    expect(tileAt(35.6812, 139.7671, 14)).toEqual({ z: 14, x: 14552, y: 6451 });
    expect(tileAt(0, 0, 1)).toEqual({ z: 1, x: 1, y: 1 });
  });

  it("covers each stop at full detail and shares tiles between neighbours", () => {
    const one = offlineTiles([{ lat: 35.6812, lng: 139.7671 }]);
    expect(one).toContainEqual({ z: 14, x: 14552, y: 6451 });
    expect(one.filter((t) => t.z === 14)).toHaveLength(4);
    const twins = offlineTiles([
      { lat: 35.6812, lng: 139.7671 },
      { lat: 35.6813, lng: 139.7672 },
    ]);
    expect(twins).toHaveLength(one.length);
  });

  it("stays within the provider's limit", () => {
    const many = Array.from({ length: 900 }, (_, i) => ({
      lat: 31 + (i % 30) * 0.4,
      lng: 130 + Math.floor(i / 30) * 0.4,
    }));
    expect(offlineTiles(many)).toHaveLength(MAX_OFFLINE_TILES);
  });

  it("matches saved tiles after the weekly rebuild", () => {
    expect(mapCacheKey("https://t/planet/20261220_1_pt/3/1/2.pbf")).toBe(
      mapCacheKey("https://t/planet/20261227_9_pt/3/1/2.pbf"),
    );
  });

  it("ignores tiny pin moves when checking for new stops", () => {
    expect(offlineAreaKey([{ lat: 35.6811, lng: 139.7671 }])).toBe(
      offlineAreaKey([{ lat: 35.6812, lng: 139.7672 }]),
    );
  });
});

describe("importing again during the trip", () => {
  const train = (patch: Partial<TripBooking>): TripBooking => ({
    id: "mine", type: "Train", title: "Tokyo to Kyoto", confirmation: "", date: "2027-04-12", time: "09:00", ...patch,
  });

  it("keeps a booked train when the file still has the plan", () => {
    const [merged] = mergeBookings(
      [train({ time: "10:12", seat: "Car 5, seat 1E" })],
      [train({ id: "new", pending: true, notes: "Window side" })],
    );
    expect(merged).toMatchObject({ id: "mine", time: "10:12", seat: "Car 5, seat 1E", notes: "Window side" });
    expect(merged.pending).toBeFalsy();
  });

  it("marks a plan as booked when the file says so", () => {
    const [merged] = mergeBookings([train({ pending: true })], [train({ id: "new", time: "10:12", confirmation: "AB1" })]);
    expect(merged).toMatchObject({ id: "mine", time: "10:12", confirmation: "AB1" });
    expect(merged.pending).toBeFalsy();
  });

  it("keeps ticked-off stops and last trains by date", () => {
    const lastTrain = { time: "00:10", from: "Ueno" };
    const day = (patch: Partial<TripDay>): TripDay => ({ ...days[0], date: "2027-04-12", ...patch });
    const fresh = [{ ...stop("a"), id: "n1", visited: false }, { ...stop("z"), id: "n2", visited: false }];
    const [kept] = keepProgress([day({ lastTrain })], [day({ id: "new", stops: fresh })]);
    expect(kept.stops.map((s) => s.visited)).toEqual([true, false]);
    expect(kept).toMatchObject({ id: "new", lastTrain });
    // Without a date there's no telling whether it is the same day
    expect(keepProgress(days, [{ ...days[0], stops: fresh }])[0].stops[0].visited).toBe(false);
  });
});
