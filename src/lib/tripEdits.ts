import { fileField } from "@/lib/fileText";
import type { TripBooking, TripDay, TripStop } from "@/types/trip";

export type StopPatch = Partial<Omit<TripStop, "id" | "visited">>;

/** Updates a stop, optionally moving it to the end of another day. */
export function updateTripStop(
  days: TripDay[],
  dayId: string,
  stopId: string,
  patch: StopPatch,
  toDayId = dayId,
): TripDay[] {
  const stop = days
    .find((d) => d.id === dayId)
    ?.stops.find((s) => s.id === stopId);
  if (!stop) return days;
  const next = { ...stop, ...patch };
  const moving = toDayId !== dayId && days.some((d) => d.id === toDayId);

  return days.map((day) => {
    if (day.id === dayId) {
      return {
        ...day,
        stops: moving
          ? day.stops.filter((s) => s.id !== stopId)
          : day.stops.map((s) => (s.id === stopId ? next : s)),
      };
    }
    return moving && day.id === toDayId
      ? { ...day, stops: [...day.stops, next] }
      : day;
  });
}

/** Airports in a title like "AB1 Tokyo (NRT) to Seattle (SEA)" */
const airports = (b: TripBooking) =>
  b.type === "Flight" ? [...(b.title.match(/\b[A-Z]{3}\b/g) ?? [])] : [];

/** The same flight can get a new number or time, but not another route on that day. */
const bookingKey = (b: TripBooking) =>
  [b.type, b.date, airports(b).join() || fileField(b.title).toLowerCase()].join("|");

const filledIn = (b: TripBooking): Partial<TripBooking> =>
  Object.fromEntries(Object.entries(b).filter(([, value]) => value));

/** Importing again updates bookings, and never empties what was filled in by hand. */
export function mergeBookings(current: TripBooking[], incoming: TripBooking[]): TripBooking[] {
  const updates = new Map(incoming.map((b) => [bookingKey(b), b]));
  const kept = current.map((b) => {
    const update = updates.get(bookingKey(b));
    if (!update) return b;
    updates.delete(bookingKey(b));
    // Once it's booked, a plan from before that only fills in the blanks
    if (update.pending && !b.pending) return { ...update, ...filledIn(b), pending: undefined, id: b.id };
    return { ...b, ...filledIn(update), pending: update.pending, id: b.id };
  });
  return sortBookings([...kept, ...updates.values()]);
}

/** Importing again keeps what was ticked off, and last trains added by hand. */
export function keepProgress(current: TripDay[], incoming: TripDay[]): TripDay[] {
  return incoming.map((day) => {
    const before = current.filter((d) => d.date && d.date === day.date);
    const visited = before.flatMap((d) => d.stops.filter((s) => s.visited).map((s) => fileField(s.title)));
    const lastTrain = day.lastTrain ?? before[0]?.lastTrain;
    return {
      ...day,
      stops: day.stops.map((s) => (visited.includes(fileField(s.title)) ? { ...s, visited: true } : s)),
      ...(lastTrain && { lastTrain }),
    };
  });
}

/** Adds the lines that aren't there yet, under their heading. */
export function mergeNotes(current: string, incoming: string): string {
  if (!current.trim()) return incoming;
  let result = current;
  for (const block of incoming.split("\n\n")) {
    const [heading, ...lines] = block.split("\n");
    const have = result.split("\n");
    const missing = lines.filter((line) => !have.includes(line));
    if (missing.length === 0) continue;
    const at = have.indexOf(heading);
    if (at < 0) result += `\n\n${[heading, ...missing].join("\n")}`;
    else {
      let end = at + 1;
      while (have[end]?.startsWith("- ")) end++;
      have.splice(end, 0, ...missing);
      result = have.join("\n");
    }
  }
  return result;
}

/** Earliest first; bookings without a date go last. */
export function sortBookings(bookings: TripBooking[]): TripBooking[] {
  const key = (b: TripBooking) => `${b.date || "9999"} ${b.time}`;
  const sorted = [...bookings].sort((a, b) => key(a).localeCompare(key(b)));
  // Flying home over the date line, the second flight leaves at an earlier local time
  for (let i = 1; i < sorted.length; i++) {
    const [first, second] = [sorted[i - 1], sorted[i]];
    const [from] = airports(first);
    const to = airports(second).slice(-1)[0];
    if (from && from === to && first.date === second.date && airports(first).slice(-1)[0] !== airports(second)[0]) {
      sorted.splice(i - 1, 2, second, first);
    }
  }
  return sorted;
}
