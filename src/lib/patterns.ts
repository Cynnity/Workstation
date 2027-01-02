import { isPlanned } from "@/lib/life";
import { mondayOf } from "@/lib/rpg";
import { hoursIn } from "@/lib/shifts";
import { shiftDateKey } from "@/lib/when";
import type { ExpenseEntry } from "@/types/budget";
import type { Habit, MoodDay } from "@/types/life";
import type { PracticeSession } from "@/types/rpg";
import type { ShiftsState } from "@/types/shifts";
import type { CompletedWorkout } from "@/types/workouts";

/**
 * What tends to happen in the same weeks. It only compares whole weeks, and would
 * rather miss a link than show one that's chance.
 */
export type MeasureId = "shifts" | "workouts" | "habits" | "focus" | "spending" | "mood";

export interface PatternData {
  workouts: CompletedWorkout[];
  sessions: PracticeSession[];
  habits: Habit[];
  expenses: ExpenseEntry[];
  shifts: ShiftsState;
  moods: MoodDay[];
  /** Days on any trip */
  tripDays: string[];
}

export interface Week {
  /** The Monday it starts on */
  monday: string;
  /** Minutes, how many, a share from 0 to 1, dollars, or a mood. Missing when it wasn't kept that week. */
  values: Partial<Record<MeasureId, number>>;
}

/** In the order a pattern names them: what you plan first, how it felt last. */
export const MEASURES: { id: MeasureId; name: string; more: string; less: string; many?: true }[] = [
  { id: "shifts", name: "Hours at work", more: "more hours at work", less: "fewer hours at work", many: true },
  { id: "workouts", name: "Workouts", more: "more workouts", less: "fewer workouts", many: true },
  { id: "habits", name: "Habits done", more: "more habits done", less: "fewer habits done", many: true },
  { id: "focus", name: "Focus time", more: "more focus time", less: "less focus time" },
  { id: "spending", name: "Spending", more: "more spending", less: "less spending" },
  { id: "mood", name: "Mood", more: "a better mood", less: "a lower mood" },
];
export const measure = (id: MeasureId) => MEASURES.find((m) => m.id === id)!;

export const MIN_WEEKS = 8;
const MIN_SIDE = 3;
const MIN_MOODS = 3;
const MIN_CHANGE = 0.1;

const sum = (list: number[]) => list.reduce((total, n) => total + n, 0);
const average = (list: number[]) => sum(list) / list.length;

/** Every whole week in which something was kept, oldest first. */
export function weeklyNumbers(data: PatternData, today: string): Week[] {
  const thisWeek = mondayOf(today);
  const weeks = new Map<string, Week>();
  const away = new Set(data.tripDays.map(mondayOf));
  const set = (monday: string, id: MeasureId, value: number) => {
    if (monday >= thisWeek || away.has(monday)) return;
    const week = weeks.get(monday) ?? { monday, values: {} };
    week.values[id] = value;
    weeks.set(monday, week);
  };

  /** From the first whole week to the last one with anything in it */
  const fill = (id: MeasureId, dates: string[], valueOf: (monday: string) => number | undefined, until?: string) => {
    if (dates.length === 0) return;
    const first = dates.reduce((a, b) => (b < a ? b : a));
    const last = until ?? dates.reduce((a, b) => (b > a ? b : a));
    for (let monday = mondayOf(shiftDateKey(first, 6)); monday <= last && monday < thisWeek; monday = shiftDateKey(monday, 7)) {
      const value = valueOf(monday);
      if (value !== undefined) set(monday, id, value);
    }
  };
  const totals = (list: { date: string; amount: number }[]) => {
    const perWeek = new Map<string, number>();
    for (const { date, amount } of list) perWeek.set(mondayOf(date), (perWeek.get(mondayOf(date)) ?? 0) + amount);
    return perWeek;
  };

  const workouts = totals(data.workouts.map((w) => ({ date: w.date, amount: 1 })));
  fill("workouts", data.workouts.map((w) => w.date), (monday) => workouts.get(monday) ?? 0);

  const focused = data.sessions.filter((s) => s.kind === "focus");
  const focus = totals(focused);
  fill("focus", focused.map((s) => s.date), (monday) => focus.get(monday) ?? 0);

  // No spending at all more likely means that it wasn't written down
  const spending = totals(data.expenses);
  fill("spending", data.expenses.map((e) => e.date), (monday) => spending.get(monday));

  const ticked = data.habits.flatMap((h) => Object.keys(h.done));
  fill("habits", ticked, (monday) => {
    let [planned, done] = [0, 0];
    for (const habit of data.habits) {
      const since = new Date(habit.createdAt).getTime();
      for (let i = 0; i < 7; i++) {
        const date = shiftDateKey(monday, i);
        const ticked = Boolean(habit.done[date]);
        if (ticked) done += 1;
        if (ticked || (isPlanned(habit, date) && new Date(`${date}T23:59:59`).getTime() >= since)) planned += 1;
      }
    }
    return planned > 0 ? done / planned : undefined;
  });

  const { rules, added, extraTime } = data.shifts;
  fill(
    "shifts",
    [...rules.map((r) => r.from), ...added.map((s) => s.date), ...extraTime.map((e) => e.date)],
    (monday) => hoursIn(data.shifts, monday, shiftDateKey(monday, 6)).total,
    today,
  );

  const moods = new Map<string, number[]>();
  for (const { id, mood } of data.moods) moods.set(mondayOf(id), [...(moods.get(mondayOf(id)) ?? []), mood]);
  for (const [monday, list] of moods) if (list.length >= MIN_MOODS) set(monday, "mood", average(list));

  return [...weeks.values()].sort((a, b) => a.monday.localeCompare(b.monday));
}

export function enoughWeeks(weeks: Week[]): Record<MeasureId, number> {
  return Object.fromEntries(MEASURES.map(({ id }) => [id, weeks.filter((w) => w.values[id] !== undefined).length])) as Record<MeasureId, number>;
}

/** Places in order of size, where equal ones share theirs. One huge week then counts no more than a large one. */
function ranks(list: number[]): number[] {
  return list.map((n) => list.filter((m) => m < n).length + (list.filter((m) => m === n).length + 1) / 2);
}

/** From -1, always the opposite, to 1, always together. 0 when one of them never changes. */
function link(a: number[], b: number[]): number {
  const [x, y] = [ranks(a), ranks(b)];
  const [mx, my] = [average(x), average(y)];
  const spread = Math.sqrt(sum(x.map((n) => (n - mx) ** 2)) * sum(y.map((n) => (n - my) ** 2)));
  return spread === 0 ? 0 : sum(x.map((n, i) => (n - mx) * (y[i] - my))) / spread;
}
/** Fewer weeks need a clearer link. This lets through about 1 in 100 by chance. */
const clearEnough = (weeks: number) => 3 / Math.sqrt(weeks + 7);

interface Side {
  weeks: number;
  average: number;
}
export interface Pattern {
  a: MeasureId;
  b: MeasureId;
  /** Both go up together. Otherwise one goes up when the other goes down. */
  together: boolean;
  /** How many weeks it's based on */
  weeks: number;
  /** `b` in the weeks with more of `a`, and in those with less */
  more: Side;
  less: Side;
  strength: number;
}

function compare(weeks: Week[], a: MeasureId, b: MeasureId): Pattern | null {
  const both = weeks.flatMap(({ values }) => (values[a] === undefined || values[b] === undefined ? [] : [[values[a], values[b]]]));
  if (both.length < MIN_WEEKS) return null;
  const strength = link(both.map(([x]) => x), both.map(([, y]) => y));
  if (Math.abs(strength) < clearEnough(both.length)) return null;

  const sorted = both.map(([x]) => x).sort((x, y) => x - y);
  const middle = (sorted[(sorted.length - 1) >> 1] + sorted[sorted.length >> 1]) / 2;
  let more = both.filter(([x]) => x > middle);
  if (more.length < MIN_SIDE) more = both.filter(([x]) => x >= middle);
  const less = both.filter((pair) => !more.includes(pair));
  if (more.length < MIN_SIDE || less.length < MIN_SIDE) return null;

  const [high, low] = [average(more.map(([, y]) => y)), average(less.map(([, y]) => y))];
  // What it says has to be visible in the averages too
  if (high > low !== strength > 0 || Math.abs(high - low) < MIN_CHANGE * Math.max(high, low)) return null;
  return {
    a, b, together: strength > 0, weeks: both.length, strength: Math.abs(strength),
    more: { weeks: more.length, average: high },
    less: { weeks: less.length, average: low },
  };
}

/** The clearest first. */
export function findPatterns(weeks: Week[]): Pattern[] {
  const found = MEASURES.flatMap((a, i) => MEASURES.slice(i + 1).flatMap((b) => compare(weeks, a.id, b.id) ?? []));
  return found.sort((x, y) => y.strength - x.strength || y.weeks - x.weeks);
}

export function patternText({ a, b, together }: Pattern): string {
  const first = measure(a);
  const text = `${first.more} ${first.many ? "tend" : "tends"} to go with ${together ? measure(b).more : measure(b).less}`;
  return text[0].toUpperCase() + text.slice(1);
}
