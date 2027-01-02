import { TRIP_PREFIX } from "@/lib/canvasImport";
import { makeId } from "@/lib/id";
import { placeOf } from "@/lib/tripPlace";
import { TRIP_DAY_COLORS, type TripState } from "@/types/trip";
import type { TripEntry, TripsState } from "@/types/trips";

/** The first trip keeps the file it always had. */
export const JAPAN_ENTRY: TripEntry = {
  id: "japan",
  file: "japan-trip.json",
  name: "Japan",
  color: TRIP_DAY_COLORS[0],
  addedAt: 0,
};

export const emptyTrips = (): TripsState => ({ version: 1, updatedAt: 0, trips: [JAPAN_ENTRY] });

export const tripFile = (id: string) => `trip-${id}.json`;
export const tripIdOf = (file: string) => file.match(/^trip-(.+)\.json$/)?.[1] ?? null;

/** Trips that are on the device, but not in the list. */
export const missingEntries = (files: string[], list: TripEntry[]) =>
  files.flatMap((file) => tripIdOf(file) ?? []).filter((id) => !list.some((t) => t.id === id));

export function tripDates(days: { date: string }[]): { start?: string; end?: string } {
  const dates = days.map((d) => d.date).filter(Boolean).sort();
  return dates.length > 0 ? { start: dates[0], end: dates[dates.length - 1] } : {};
}

/** The one going on, else the next one, else one without dates, else the last one that ended. */
export function activeTripId(trips: { id: string; days: { date: string }[] }[], today: string): string | null {
  const dated = trips.map((t) => ({ id: t.id, ...tripDates(t.days) }));
  const ahead = dated.filter((t) => t.end && t.end >= today).sort((a, b) => a.start!.localeCompare(b.start!));
  const over = dated.filter((t) => t.end && t.end < today).sort((a, b) => b.end!.localeCompare(a.end!));
  return (ahead[0] ?? dated.find((t) => !t.end) ?? over[0])?.id ?? null;
}

/** To-dos imported with a trip carry its id in theirs. Those of Japan came first and don't. */
export const taskPrefix = (tripId: string) => (tripId === JAPAN_ENTRY.id ? TRIP_PREFIX : `${TRIP_PREFIX}${tripId}-`);

/** To-dos added by hand go with the trip that counts now. */
export function tasksFor<T extends { id: string }>(tasks: T[], tripId: string, allIds: string[], activeId: string): T[] {
  const others = allIds.filter((id) => id !== JAPAN_ENTRY.id);
  return tasks.filter(({ id }) => {
    const owner = others.find((t) => id.startsWith(taskPrefix(t))) ?? (id.startsWith(TRIP_PREFIX) ? JAPAN_ENTRY.id : activeId);
    return owner === tripId;
  });
}

/** The same color on every device, without having to save it first. */
export const tripColor = (id: string) =>
  TRIP_DAY_COLORS[[...id].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 9973, 0) % TRIP_DAY_COLORS.length];

export interface NewTrip {
  name: string;
  country: string;
  /** Where its days start out. The country when missing */
  city?: string;
  currency: string;
  timeZone: string;
  start: string;
  end: string;
  budgetUsd: number;
  /** Of its currency for 1 USD */
  rate: number;
}

const MOST_DAYS = 120;
const DAY_MS = 86_400_000;

export function blankTrip({ name, country, city: typed, currency, timeZone, start, end, budgetUsd, rate }: NewTrip): TripState {
  const first = Date.parse(`${start}T00:00:00Z`);
  const last = Date.parse(`${end || start}T00:00:00Z`);
  const length = Number.isFinite(first) ? Math.min(MOST_DAYS, Math.max(1, Math.round((last - first) / DAY_MS) + 1)) : 0;
  const city = typed?.trim() || placeOf({ country }).name;
  return {
    version: 1,
    tripName: name.trim() || placeOf({ country }).name,
    country,
    currency,
    timeZone,
    totalBudgetUsd: Math.max(0, Math.round(budgetUsd)),
    jpyPerUsd: rate,
    days: Array.from({ length }, (_, i) => ({
      id: `${makeId("day")}${i}`,
      dayNumber: i + 1,
      date: new Date(first + i * DAY_MS).toISOString().slice(0, 10),
      city,
      color: TRIP_DAY_COLORS[i % TRIP_DAY_COLORS.length],
      stops: [],
    })),
    expenses: [],
    updatedAt: Date.now(),
  };
}
