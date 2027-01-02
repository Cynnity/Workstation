import { isDeadline } from "@/lib/dayPlan";
import { getTodayDateKey } from "@/config/widgets";
import { isPaid, topCategoryId } from "@/lib/budget";
import { schoolClock } from "@/lib/dueTime";
import { dayInText, formatClock, shiftDateKey } from "@/lib/when";
import type { ExpenseEntry, RecurringBill } from "@/types/budget";
import type { WorkspaceItem } from "@/types/records";
import type { TripDay } from "@/types/trip";
import type { CompletedWorkout, WorkoutTemplate } from "@/types/workouts";

export interface Agenda {
  overdue: WorkspaceItem[];
  today: WorkspaceItem[];
  tomorrow: WorkspaceItem[];
}

const isDone = (item: WorkspaceItem) => item.status === "Done";

export function getAgenda(items: WorkspaceItem[], today: string): Agenda {
  const plannedFor = (i: WorkspaceItem) => i.plannedAt?.slice(0, 10);
  const isOn = (i: WorkspaceItem, day: string) => i.date === day || plannedFor(i) === day;
  // Planning your own task for a later day is fine, but a deadline has passed
  const isOverdue = (i: WorkspaceItem) =>
    i.date < today && !isDone(i) && (isDeadline(i) || (plannedFor(i) ?? "") < today);
  // Tasks without a time come after timed ones, finished ones last
  const key = (i: WorkspaceItem) =>
    `${isDone(i) ? 1 : 0} ${i.plannedAt ?? `${i.date}T${i.time ?? "99:99"}`} ${i.title}`;
  const sorted = [...items].sort((a, b) => key(a).localeCompare(key(b)));
  const tomorrowKey = shiftDateKey(today, 1);
  return {
    overdue: sorted.filter(isOverdue),
    today: sorted.filter((i) => isOn(i, today) && !isOverdue(i)),
    tomorrow: sorted.filter((i) => isOn(i, tomorrowKey) && !isDone(i) && !isOn(i, today) && !isOverdue(i)),
  };
}

/**
 * The workout that followed the latest one last time, else the next template
 * in the list.
 */
export function suggestWorkout(
  templates: WorkoutTemplate[],
  history: CompletedWorkout[],
): WorkoutTemplate | null {
  if (templates.length === 0) return null;
  const byName = (name: string) => templates.find((t) => t.name === name);
  const names = [...history]
    .sort((a, b) => b.date.localeCompare(a.date) || b.finishedAt - a.finishedAt)
    .map((h) => h.name)
    .filter((name) => byName(name));
  if (names.length === 0) return templates[0];

  const before = names.indexOf(names[0], 1);
  // names is newest first, so the one that followed sits just before it
  if (before > 1) return byName(names[before - 1])!;
  const index = templates.indexOf(byName(names[0])!);
  return templates[(index + 1) % templates.length];
}

export interface UpcomingBill {
  bill: RecurringBill;
  date: string;
}

/** Active bills due from today through the next `days` days, without those ticked as paid. */
export function getUpcomingBills(
  bills: RecurringBill[],
  today: string,
  days = 7,
): UpcomingBill[] {
  const end = shiftDateKey(today, days);
  const [year, month] = today.split("-").map(Number);
  return bills
    .filter((bill) => bill.active)
    .flatMap((bill) =>
      [0, 1].map((offset) => {
        const lastDay = new Date(year, month + offset, 0).getDate();
        const first = new Date(year, month - 1 + offset, 1);
        const key = `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, "0")}`;
        const day = String(Math.min(bill.dueDay, lastDay)).padStart(2, "0");
        return { bill, date: `${key}-${day}` };
      }),
    )
    .filter(({ bill, date }) => date >= today && date <= end && !isPaid(bill, date.slice(0, 7)))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export type TripStatus =
  | { phase: "before"; daysLeft: number; day: TripDay }
  | { phase: "during"; day: TripDay }
  /** A date inside the trip that has no day of its own */
  | { phase: "gap"; day: TripDay }
  | { phase: "after" };

/** Null when no day has a date yet. */
export function getTripStatus(
  days: TripDay[],
  today: string,
): TripStatus | null {
  const dated = days
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.date))
    .sort((a, b) => a.date.localeCompare(b.date));
  if (dated.length === 0) return null;
  const current = dated.find((d) => d.date === today);
  if (current) return { phase: "during", day: current };
  const next = dated.find((d) => d.date > today);
  if (!next) return { phase: "after" };
  if (next === dated[0]) {
    const ms = Date.parse(next.date) - Date.parse(today);
    return {
      phase: "before",
      daysLeft: Math.round(ms / 86_400_000),
      day: next,
    };
  }
  return { phase: "gap", day: next };
}

/**
 * Goes by the device's own date. Phones switch to Japan time on landing, and the
 * days spent getting there and back are on the date at home.
 */
export function getCurrentTripStatus(
  days: TripDay[],
  now = Date.now(),
): TripStatus | null {
  return getTripStatus(days, getTodayDateKey(new Date(now)));
}

export interface WeekRange {
  start: string;
  end: string;
  /** True once every day in it has passed or is today */
  complete: boolean;
}

/** Monday to Sunday. On Mondays it's still last week, so the recap can be read. */
export function getRecapWeek(today: string): WeekRange {
  const weekday = (new Date(`${today}T12:00:00`).getDay() + 6) % 7;
  const start = shiftDateKey(today, weekday === 0 ? -7 : -weekday);
  const end = shiftDateKey(start, 6);
  return { start, end, complete: today >= end };
}

export interface WeekRecap {
  tasksDone: number;
  tasksLeft: number;
  spent: number;
  /** Spending in the same days of the week before */
  spentBefore: number;
  topCategoryId: string | null;
  workouts: number;
  personalRecords: number;
  journalEntries: number;
  activeDays: number;
}

export function getWeekRecap(
  range: WeekRange,
  today: string,
  data: {
    tasks: WorkspaceItem[];
    journal: WorkspaceItem[];
    expenses: ExpenseEntry[];
    history: CompletedWorkout[];
    activity: Record<string, number>;
  },
): WeekRecap {
  // An unfinished week is compared with the same part of the last one
  const end = today < range.end ? today : range.end;
  const inWeek = (date: string) => date >= range.start && date <= end;
  const inWeekBefore = (date: string) => inWeek(shiftDateKey(date, 7));
  const sum = (list: ExpenseEntry[]) => list.reduce((s, e) => s + e.amount, 0);

  const tasks = data.tasks.filter((t) => inWeek(t.date));
  const expenses = data.expenses.filter((e) => inWeek(e.date));
  const history = data.history.filter((h) => inWeek(h.date));

  return {
    tasksDone: tasks.filter(isDone).length,
    tasksLeft: tasks.filter((t) => !isDone(t)).length,
    spent: sum(expenses),
    spentBefore: sum(data.expenses.filter((e) => inWeekBefore(e.date))),
    topCategoryId: topCategoryId(expenses),
    workouts: history.length,
    personalRecords: history.reduce((s, h) => s + h.prCount, 0),
    journalEntries: data.journal.filter((j) => inWeek(j.date)).length,
    activeDays: Object.entries(data.activity).filter(
      ([date, count]) => count > 0 && inWeek(date),
    ).length,
  };
}

export function greeting(hour: number): string {
  if (hour < 5) return "Up late";
  if (hour < 12) return "Good morning";
  return hour < 18 ? "Good afternoon" : "Good evening";
}

/** The time to show on `today`: when it's planned, else its own. */
export function taskWhen(item: WorkspaceItem, today: string): string {
  if (item.plannedAt?.startsWith(today)) {
    const time = formatClock(item.plannedAt.slice(11));
    return item.date === today ? time : `${time}, due ${dayInText(item.date, today)}`;
  }
  if (!item.time) return "";
  const there = schoolClock(item);
  return formatClock(item.time) + (there ? ` (${there})` : "");
}
