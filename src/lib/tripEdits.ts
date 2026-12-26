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

/** Earliest first; bookings without a date go last. */
export function sortBookings(bookings: TripBooking[]): TripBooking[] {
  const key = (b: TripBooking) => `${b.date || "9999"} ${b.time}`;
  return [...bookings].sort((a, b) => key(a).localeCompare(key(b)));
}
