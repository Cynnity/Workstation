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

/** `formatDay` inside a sentence: "due tomorrow", "due Friday" */
export const dayInText = (dateKey: string, today = getTodayDateKey()) =>
  formatDay(dateKey, today).replace(/^(To|Yes)/, (start) => start.toLowerCase());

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

/** "Jan 15", or "Thu, Jan 15" with the weekday. Takes a date or a moment. */
export function shortDate(day: string | number, weekday = false): string {
  const date = new Date(typeof day === "number" ? day : `${day}T12:00:00`);
  if (Number.isNaN(date.getTime())) return String(day);
  return date.toLocaleDateString(undefined, {
    ...(weekday && { weekday: "short" }),
    month: "short",
    day: "numeric",
  });
}

/** "Jan 11 to Feb 3", with the year when it isn't this one */
export function formatDateRange(start: string, end = start, today = getTodayDateKey()): string {
  const days = start === end ? shortDate(start) : `${shortDate(start)} to ${shortDate(end)}`;
  return end.slice(0, 4) === today.slice(0, 4) ? days : `${days}, ${end.slice(0, 4)}`;
}

/** "Jan 15, 2027, 6:00 PM" */
export function dateAndTime(at: number | string): string {
  return new Date(at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

/** Monday first, numbered like Date.getDay(): Sunday is 0. */
export const WEEK = [1, 2, 3, 4, 5, 6, 0];

export function weekdayName(day: number, style: "short" | "long" = "short"): string {
  // January 3, 2027 is a Sunday
  return new Date(2027, 0, 3 + day).toLocaleDateString(undefined, { weekday: style });
}

/** "18:00" in the reader's own clock format */
export function formatClock(time: string): string {
  return new Date(`2000-01-01T${time}:00`).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}
