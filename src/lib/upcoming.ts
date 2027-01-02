import type { Countdown } from "@/types/life";
import type { WorkspaceItem } from "@/types/records";
import type { ShiftsState } from "@/types/shifts";
import { upcomingCountdowns } from "./life";
import { periodOf, periodPay } from "./pay";
import { dayOf, hasEnded, shiftDates } from "./shifts";
import { getAgenda, taskWhen } from "./today";
import { formatClock, shiftDateKey } from "./when";
import { getTodayDateKey } from "@/config/widgets";

export interface UpcomingItem {
  id: string;
  kind: "shift" | "task" | "date" | "payday";
  title: string;
  /** YYYY-MM-DD */
  date: string;
  /** Times, when there are any */
  detail?: string;
  /** A task whose day has passed */
  late?: boolean;
  /** What a payday should bring in */
  amount?: number;
}

/** How many days ahead each kind is worth a mention */
const AHEAD = { shift: 7, task: 7, payday: 14, date: 30 };

/** Everything worth knowing about the next days: late tasks first, then by date. */
export function comingUp(
  { shifts, tasks, countdowns }: { shifts: ShiftsState; tasks: WorkspaceItem[]; countdowns: Countdown[] },
  now = Date.now(),
): UpcomingItem[] {
  const today = getTodayDateKey(new Date(now));
  const until = (days: number) => shiftDateKey(today, days);
  const late = getAgenda(tasks, today).overdue;

  const taskItem = (t: WorkspaceItem): UpcomingItem => {
    // The day it's planned for comes first, unless that has passed
    const planned = t.plannedAt && t.plannedAt.slice(0, 10) >= today ? t.plannedAt.slice(0, 10) : undefined;
    const date = planned && planned < t.date ? planned : t.date;
    const detail = taskWhen(t, date);
    return { id: `task-${t.id}`, kind: "task", title: t.title || "Untitled task", date, ...(detail && { detail }) };
  };

  // From yesterday, for a night shift that is still going on
  const work = shiftDates(until(-1), until(AHEAD.shift)).flatMap((date) =>
    dayOf(shifts, date)
      .shifts.filter((s) => !hasEnded(date, s, now))
      .map((s): UpcomingItem & { start: string } => ({
        id: `shift-${date}-${s.key}`,
        kind: "shift",
        title: "Work",
        date,
        detail: `${formatClock(s.start)} – ${formatClock(s.end)}`,
        start: s.start,
      })),
  );

  const paydays: UpcomingItem[] = [];
  if (shifts.periods && shifts.rates.length > 0) {
    let period = periodOf(shifts.periods, until(-shifts.periods.paydayAfter));
    while (period.payday < today) period = periodOf(shifts.periods, shiftDateKey(period.to, 1));
    const { amount } = periodPay(shifts, period);
    if (amount > 0 && period.payday <= until(AHEAD.payday)) {
      paydays.push({ id: `payday-${period.from}`, kind: "payday", title: "Payday", date: period.payday, amount });
    }
  }

  const coming = [
    ...work.map((item) => ({ item, time: item.start })),
    ...tasks
      .filter((t) => t.status !== "Done" && !late.includes(t))
      .map((t) => ({ item: taskItem(t), time: t.time ?? "98" }))
      .filter(({ item }) => item.date >= today && item.date <= until(AHEAD.task)),
    ...paydays.map((item) => ({ item, time: "99" })),
    ...upcomingCountdowns(countdowns, today)
      .filter((c) => c.daysLeft <= AHEAD.date)
      .map((c) => ({ item: { id: `date-${c.id}`, kind: "date" as const, title: c.title, date: c.next }, time: "97" })),
  ]
    .sort((a, b) => `${a.item.date} ${a.time}`.localeCompare(`${b.item.date} ${b.time}`))
    .map(({ item }) => item);

  return [...late.map((t) => ({ ...taskItem(t), late: true })), ...coming];
}

/** The ones there's room for: late tasks take at most half, and the next shift always shows. */
export function pickUpcoming(items: UpcomingItem[], limit: number): UpcomingItem[] {
  const coming = items.filter((i) => !i.late);
  const late = items.filter((i) => i.late).slice(0, Math.max(Math.floor(limit / 2), limit - coming.length));
  const shown = coming.slice(0, limit - late.length);
  const shift = coming.find((i) => i.kind === "shift");
  if (shift && shown.length > 0 && !shown.includes(shift)) shown[shown.length - 1] = shift;
  return [...late, ...shown];
}
