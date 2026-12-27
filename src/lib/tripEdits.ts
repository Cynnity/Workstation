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
