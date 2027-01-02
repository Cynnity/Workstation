import type {
  AddedShift,
  ExtraTime,
  ShiftException,
  ShiftHours,
  ShiftRule,
  ShiftsState,
  TimeOff,
} from "@/types/shifts";
import { daysBetween, shiftDateKey, shortDate, weekdayName } from "./when";

export const emptyShifts = (): ShiftsState => ({
  version: 1,
  updatedAt: 0,
  rules: [],
  exceptions: [],
  added: [],
  timeOff: [],
  extraTime: [],
  rates: [],
  paychecks: [],
});

const weekdayOf = (date: string) => new Date(`${date}T12:00:00`).getDay();

/** Every day from one date to another, both included. */
export function shiftDates(from: string, to: string): string[] {
  return Array.from({ length: Math.max(0, daysBetween(from, to) + 1) }, (_, i) => shiftDateKey(from, i));
}

/** The first day on or after `date` with this weekday. */
const firstOn = (date: string, weekday: number) => shiftDateKey(date, (weekday - weekdayOf(date) + 7) % 7);

function fallsOn(rule: ShiftRule, date: string): boolean {
  if (date < rule.from || (rule.until && date > rule.until)) return false;
  if (weekdayOf(date) !== rule.weekday) return false;
  if (rule.repeat === "weekly") return true;
  if (rule.repeat === "biweekly") {
    return daysBetween(rule.anchor ?? firstOn(rule.from, rule.weekday), date) % 14 === 0;
  }
  const [year, month, day] = date.split("-").map(Number);
  if (rule.nth === -1) return day + 7 > new Date(year, month, 0).getDate();
  return Math.ceil(day / 7) === (rule.nth ?? 1);
}

/** The next few dates of a regular shift, to check it's set up right. */
export function nextDates(rule: ShiftRule, today: string, count: number): string[] {
  const start = rule.from > today ? rule.from : today;
  // A monthly one can be up to five weeks away
  return shiftDates(start, shiftDateKey(start, count * 36)).filter((d) => fallsOn(rule, d)).slice(0, count);
}

/** The moments a shift starts and ends, so nights with a clock change come out right. */
function moments(date: string, { start, end }: ShiftHours): [number, number] {
  const lastDay = end <= start ? shiftDateKey(date, 1) : date;
  return [new Date(`${date}T${start}:00`).getTime(), new Date(`${lastDay}T${end}:00`).getTime()];
}

export function paidMinutes(date: string, hours: ShiftHours): number {
  const [start, end] = moments(date, hours);
  return Math.max(0, Math.round((end - start) / 60_000) - (hours.breakMin ?? 0));
}

export interface DayShift extends ShiftHours {
  /** Unique on its day */
  key: string;
  kind: "regular" | "changed" | "added";
  minutes: number;
  /** Not for an added one */
  ruleId?: string;
}

export interface ShiftDay {
  date: string;
  shifts: DayShift[];
  /** Regular shifts that are off on this day only */
  dropped: DayShift[];
  timeOff?: TimeOff;
  /** Regular shifts are off for this one, except any put back */
  holiday?: string;
  extraTime: ExtraTime[];
  /** Different from the regular schedule */
  changed: boolean;
}

const pickHours = ({ start, end, breakMin }: ShiftHours): ShiftHours => ({
  start,
  end,
  ...(breakMin ? { breakMin } : {}),
});

const sameHours = (a: ShiftHours, b: ShiftHours) =>
  a.start === b.start && a.end === b.end && (a.breakMin ?? 0) === (b.breakMin ?? 0);

const exceptionId = (ruleId: string, date: string) => `${ruleId}@${date}`;

/** The nth weekday of a month as a date, or the last one with -1. */
function nthWeekday(year: number, month: number, weekday: number, nth: number): string {
  const key = `${year}-${String(month).padStart(2, "0")}`;
  const first = firstOn(`${key}-01`, weekday);
  if (nth > 0) return shiftDateKey(first, (nth - 1) * 7);
  const last = `${key}-${new Date(year, month, 0).getDate()}`;
  return shiftDateKey(last, -((weekdayOf(last) - weekday + 7) % 7));
}

/** Easter Sunday, by the anonymous Gregorian method. */
function easter(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const days = h + l - 7 * m + 114;
  return `${year}-${String(Math.floor(days / 31)).padStart(2, "0")}-${String((days % 31) + 1).padStart(2, "0")}`;
}

/** The ids are saved, so they can't change. */
export const HOLIDAYS: { id: string; name: string; on: (year: number) => string }[] = [
  { id: "christmas-eve", name: "Christmas Eve", on: (y) => `${y}-12-24` },
  { id: "christmas", name: "Christmas Day", on: (y) => `${y}-12-25` },
  { id: "new-years-eve", name: "New Year’s Eve", on: (y) => `${y}-12-31` },
  { id: "new-year", name: "New Year’s Day", on: (y) => `${y}-01-01` },
  { id: "easter", name: "Easter Sunday", on: easter },
  { id: "memorial", name: "Memorial Day", on: (y) => nthWeekday(y, 5, 1, -1) },
  { id: "july-4", name: "July 4th", on: (y) => `${y}-07-04` },
  { id: "labor", name: "Labor Day", on: (y) => nthWeekday(y, 9, 1, 1) },
  { id: "thanksgiving", name: "Thanksgiving", on: (y) => nthWeekday(y, 11, 4, 4) },
];
const USUALLY_OFF = ["christmas-eve", "christmas", "new-years-eve", "new-year"];

export const holidaysOff = (state: Pick<ShiftsState, "holidays">) => state.holidays ?? USUALLY_OFF;

/** The name of the holiday that takes regular shifts off this day. */
export function holidayOn(state: Pick<ShiftsState, "holidays">, date: string): string | undefined {
  const off = holidaysOff(state);
  const year = Number(date.slice(0, 4));
  return HOLIDAYS.find((h) => off.includes(h.id) && h.on(year) === date)?.name;
}

/** What a day looks like after every change to it. An overnight shift belongs to the day it starts. */
export function dayOf(state: ShiftsState, date: string): ShiftDay {
  const timeOff = state.timeOff.filter((t) => t.from <= date && date <= t.to).sort((a, b) => b.createdAt - a.createdAt)[0];
  const make = (hours: ShiftHours, rest: Pick<DayShift, "key" | "kind" | "ruleId">): DayShift => ({
    ...pickHours(hours),
    ...rest,
    minutes: paidMinutes(date, hours),
  });

  const shifts: DayShift[] = [];
  const dropped: DayShift[] = [];
  const regular = state.rules.filter((r) => fallsOn(r, date));
  const holiday = timeOff || regular.length === 0 ? undefined : holidayOn(state, date);
  if (!timeOff) {
    for (const rule of regular) {
      const exception = state.exceptions.find((e) => e.id === exceptionId(rule.id, date));
      const base = { key: rule.id, ruleId: rule.id };
      // On a holiday an exception can also hold the usual hours, for working it after all
      const hours = exception ? exception.hours : holiday ? undefined : rule;
      if (hours) shifts.push(make(hours, { ...base, kind: sameHours(hours, rule) ? "regular" : "changed" }));
      else dropped.push(make(rule, { ...base, kind: "regular" }));
    }
  }
  // One added after the time off was entered was added on purpose
  const added = state.added.filter((a) => a.date === date && (!timeOff || a.createdAt > timeOff.createdAt));
  for (const shift of added) shifts.push(make(shift, { key: shift.id, kind: "added" }));
  shifts.sort((a, b) => a.start.localeCompare(b.start));

  const extraTime = state.extraTime.filter((e) => e.date === date);
  return {
    date,
    shifts,
    dropped,
    ...(timeOff && { timeOff }),
    ...(holiday && { holiday }),
    extraTime,
    changed:
      holiday !== undefined ||
      dropped.length > 0 ||
      extraTime.length > 0 ||
      shifts.some((s) => s.kind !== "regular") ||
      (timeOff !== undefined && regular.length > 0),
  };
}

/** A shift counts once it has ended. */
export const hasEnded = (date: string, hours: ShiftHours, now: number) => moments(date, hours)[1] <= now;
/** Extra time has no hours, so it counts from the start of its day. */
export const hasBegun = (date: string, now: number) => new Date(`${date}T00:00:00`).getTime() <= now;

export interface Hours {
  /** All in minutes. Planned shifts, past and coming */
  scheduled: number;
  /** Worked outside shifts */
  extra: number;
  /** Shifts that have ended, and extra time up to today */
  worked: number;
  /** Shifts and extra time together */
  total: number;
}

export function hoursIn(state: ShiftsState, from: string, to: string, now = Date.now()): Hours {
  let [scheduled, extra, worked] = [0, 0, 0];
  for (const date of shiftDates(from, to)) {
    const day = dayOf(state, date);
    for (const shift of day.shifts) {
      scheduled += shift.minutes;
      if (hasEnded(date, shift, now)) worked += shift.minutes;
    }
    for (const { minutes } of day.extraTime) {
      extra += minutes;
      if (hasBegun(date, now)) worked += minutes;
    }
  }
  return { scheduled, extra, worked, total: scheduled + extra };
}

export interface DateRange {
  from: string;
  to: string;
}

export function weekOf(date: string, weekStartsOn = 0): DateRange {
  const from = shiftDateKey(date, -((weekdayOf(date) - weekStartsOn + 7) % 7));
  return { from, to: shiftDateKey(from, 6) };
}

/** The weeks that touch a month ("2030-02"). */
export function weeksOfMonth(month: string, weekStartsOn = 0): DateRange[] {
  const [year, m] = month.split("-").map(Number);
  const last = `${month}-${new Date(year, m, 0).getDate()}`;
  const weeks: DateRange[] = [];
  let week = weekOf(`${month}-01`, weekStartsOn);
  while (week.from <= last) {
    weeks.push(week);
    week = weekOf(shiftDateKey(week.from, 7), weekStartsOn);
  }
  return weeks;
}

/** Takes every shift off these days. Extra time stays. */
export function dropDays(state: ShiftsState, dates: string[]): ShiftsState {
  let next = state;
  for (const date of dates) {
    for (const shift of dayOf(state, date).shifts) {
      next = shift.ruleId
        ? setDay(next, shift.ruleId, date, undefined)
        : { ...next, added: next.added.filter((a) => a.id !== shift.key) };
    }
  }
  return next;
}

/** Puts the regular shifts that are off on these days back, with their usual hours. */
export function putBackDays(state: ShiftsState, dates: string[]): ShiftsState {
  let next = state;
  for (const date of dates) {
    for (const shift of dayOf(state, date).dropped) next = setDay(next, shift.ruleId!, date, "usual");
  }
  return next;
}

/** Moves every shift on these days by a number of days, just this once. */
export function moveDays(state: ShiftsState, dates: string[], by: number, newId: () => string, now: number): ShiftsState {
  const moving = dates.flatMap((date) => dayOf(state, date).shifts.map((shift) => ({ shift, to: shiftDateKey(date, by) })));
  let next = dropDays(state, dates);
  for (const { shift, to } of moving) {
    // A day that moved away itself, or an earlier move taken back
    const same = dayOf(next, to).dropped.find((d) => sameHours(d, shift));
    next = same
      ? setDay(next, same.ruleId!, to, "usual")
      : addShift(next, { ...pickHours(shift), id: newId(), date: to, createdAt: now });
  }
  return next;
}

/** Changes, drops (no hours) or puts back one day of a regular shift. The rule itself stays as it is. */
export function setDay(
  state: ShiftsState,
  ruleId: string,
  date: string,
  hours: ShiftHours | "usual" | undefined,
): ShiftsState {
  const id = exceptionId(ruleId, date);
  const rest = state.exceptions.filter((e) => e.id !== id);
  const rule = state.rules.find((r) => r.id === ruleId);
  const want = hours === "usual" ? rule : hours;
  // Nothing to remember when the day would be like this anyway
  const same = holidayOn(state, date) ? !want : want && (!rule || sameHours(want, rule));
  if (same || (hours === "usual" && !rule)) return { ...state, exceptions: rest };
  const exception: ShiftException = { id, ruleId, date, ...(want && { hours: pickHours(want) }) };
  return { ...state, exceptions: [...rest, exception] };
}

export type RuleInput = ShiftHours & Pick<ShiftRule, "weekday" | "repeat" | "nth">;

export function makeRule(id: string, from: string, input: RuleInput): ShiftRule {
  return {
    id,
    weekday: input.weekday,
    repeat: input.repeat,
    ...(input.repeat === "monthly" && { nth: input.nth ?? 1 }),
    // `from` is in a week with shifts, even when this weekday is already over
    ...(input.repeat === "biweekly" && { anchor: shiftDateKey(weekOf(from).from, input.weekday) }),
    from,
    ...pickHours(input),
  };
}

/** The rule that takes over from another one on a date. */
export function followUp(old: ShiftRule, from: string, input: RuleInput, id: string): ShiftRule {
  const next = makeRule(id, from, input);
  if (old.repeat === "biweekly" && next.repeat === "biweekly") {
    // Stays in the same weeks, also on another weekday
    next.anchor = shiftDateKey(old.anchor ?? firstOn(old.from, old.weekday), next.weekday - old.weekday);
  }
  if (old.until) next.until = old.until;
  return next;
}

/** Ends the old rule and starts a new one, so the weeks before `from` stay as they were. */
export function changeRule(
  state: ShiftsState,
  ruleId: string,
  from: string,
  input: RuleInput,
  newId: string,
): ShiftsState {
  const old = state.rules.find((r) => r.id === ruleId);
  if (!old) return state;
  if (from <= old.from) {
    const corrected = followUp(old, old.from, input, old.id);
    return { ...state, rules: state.rules.map((r) => (r.id === ruleId ? corrected : r)) };
  }
  const ended = stopRule(state, ruleId, from);
  return { ...ended, rules: [...ended.rules, followUp(old, from, input, newId)] };
}

/** No more of these shifts from a date on. */
export function stopRule(state: ShiftsState, ruleId: string, from: string): ShiftsState {
  const until = shiftDateKey(from, -1);
  return {
    ...state,
    rules: state.rules.flatMap((r) => {
      if (r.id !== ruleId) return [r];
      if (from <= r.from) return [];
      return [{ ...r, until: r.until && r.until < until ? r.until : until }];
    }),
  };
}

export const addShift = (state: ShiftsState, shift: AddedShift): ShiftsState => ({
  ...state,
  added: [...state.added.filter((a) => a.id !== shift.id), shift],
});

export function formatHours(minutes: number): string {
  return `${(minutes / 60).toLocaleString(undefined, { maximumFractionDigits: 2 })} h`;
}

const NTH: Record<number, string> = { 1: "First", 2: "Second", 3: "Third", 4: "Fourth", [-1]: "Last" };
export const NTH_OPTIONS = [1, 2, 3, 4, -1].map((value) => ({ value, label: NTH[value] }));

/** "Every other Friday" */
export function describeRepeat({ weekday, repeat, nth }: Pick<ShiftRule, "weekday" | "repeat" | "nth">): string {
  const day = weekdayName(weekday, "long");
  if (repeat === "weekly") return `Every ${day}`;
  if (repeat === "biweekly") return `Every other ${day}`;
  return `${NTH[nth ?? 1]} ${day} of the month`;
}

export const formatRange = ({ from, to }: DateRange) =>
  from === to ? shortDate(from) : `${shortDate(from)} – ${shortDate(to)}`;
