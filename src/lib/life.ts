import { daysBetween, shiftDateKey } from "@/lib/when";
import type { Countdown, Habit } from "@/types/life";

const weekdayOf = (date: string) => new Date(`${date}T12:00:00`).getDay();

export const isPlanned = (habit: Habit, date: string) =>
  habit.weekdays.includes(weekdayOf(date));

/**
 * Planned days in a row that were done. Days off don't break it, and neither
 * does today while it's still open.
 */
export function habitStreak(habit: Habit, today: string): number {
  if (habit.weekdays.length === 0) return 0;
  let streak = habit.done[today] ? 1 : 0;
  for (let date = shiftDateKey(today, -1); ; date = shiftDateKey(date, -1)) {
    if (habit.done[date]) streak += 1;
    else if (isPlanned(habit, date)) return streak;
  }
}

/** Share of the planned days in the last `days` that were done, 0 to 1. */
export function habitRate(habit: Habit, today: string, days = 30): number | null {
  let planned = 0;
  let done = 0;
  const start = new Date(habit.createdAt);
  for (let i = 0; i < days; i++) {
    const date = shiftDateKey(today, -i);
    if (new Date(`${date}T23:59:59`) < start && !habit.done[date]) continue;
    if (habit.done[date]) done += 1;
    if (habit.done[date] || (isPlanned(habit, date) && i > 0)) planned += 1;
  }
  return planned === 0 ? null : done / planned;
}

export function habitsToday(habits: Habit[], today: string): Habit[] {
  return habits.filter((h) => isPlanned(h, today) || h.done[today]);
}

export interface UpcomingCountdown extends Countdown {
  /** The next time it happens */
  next: string;
  daysLeft: number;
  /** Which birthday or anniversary, when the first year is known */
  years?: number;
}

export function nextDate({ date, yearly }: Countdown, today: string): string {
  if (!yearly || date >= today) return date;
  const [firstYear, month, day] = date.split("-").map(Number);
  for (let year = Math.max(firstYear, Number(today.slice(0, 4))); ; year++) {
    // February 29 falls on the 28th in other years
    const last = new Date(year, month, 0).getDate();
    const key = `${year}-${String(month).padStart(2, "0")}-${String(Math.min(day, last)).padStart(2, "0")}`;
    if (key >= today) return key;
  }
}

/** Soonest first. One-off dates that have passed are left out. */
export function upcomingCountdowns(
  items: Countdown[],
  today: string,
): UpcomingCountdown[] {
  return items
    .map((item) => {
      const next = nextDate(item, today);
      const years = Number(next.slice(0, 4)) - Number(item.date.slice(0, 4));
      return {
        ...item,
        next,
        daysLeft: daysBetween(today, next),
        ...(item.yearly && years > 0 && { years }),
      };
    })
    .filter((item) => item.daysLeft >= 0)
    .sort((a, b) => a.daysLeft - b.daysLeft || a.title.localeCompare(b.title));
}
