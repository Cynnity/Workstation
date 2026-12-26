import { getTodayDateKey } from "@/config/widgets";

export function shiftDateKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  return getTodayDateKey(new Date(y, m - 1, d + days));
}

/** Whole calendar days from one date to another. */
export function daysBetween(from: string, to: string): number {
  const utc = (key: string) => Date.parse(`${key}T00:00:00Z`);
  return Math.round((utc(to) - utc(from)) / 86_400_000);
}

/** "Today", "Tomorrow", "Friday", or "Jan 15" */
export function formatDay(dateKey: string, today = getTodayDateKey()): string {
  const away = daysBetween(today, dateKey);
  if (away === 0) return "Today";
  if (away === 1) return "Tomorrow";
  if (away === -1) return "Yesterday";
  const date = new Date(`${dateKey}T12:00:00`);
  if (away > 1 && away < 7) {
    return date.toLocaleDateString(undefined, { weekday: "long" });
  }
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    ...(dateKey.slice(0, 4) !== today.slice(0, 4) && { year: "numeric" }),
  });
}

/** "18:00" in the reader's own clock format */
export function formatClock(time: string): string {
  return new Date(`2000-01-01T${time}:00`).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}
