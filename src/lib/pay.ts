import type { Paycheck, PayPeriods, ShiftsState } from "@/types/shifts";
import { dayOf, hasBegun, hasEnded, shiftDates, type DateRange } from "./shifts";
import { daysBetween, shiftDateKey } from "./when";

export interface PayPeriod extends DateRange {
  payday: string;
}

export interface PeriodPay {
  /** Hours times the rate, before taxes */
  gross: number;
  /** Take-home, going by recent paychecks; null without any */
  estimate: number | null;
  /** What was really paid, once entered */
  takeHome?: number;
  /** Commission and bonuses, never part of the numbers above */
  extras?: number;
  /** The best number there is: paid, else estimated, else before taxes */
  amount: number;
  beforeTaxes: boolean;
}

const RECENT = 3;
const cents = (n: number) => Math.round(n * 100) / 100;
const paycheckId = (from: string) => `pay-${from}`;

/** The pay period a date is in. */
export function periodOf({ start, weeks, paydayAfter }: PayPeriods, date: string): PayPeriod {
  const length = weeks * 7;
  const from = shiftDateKey(start, Math.floor(daysBetween(start, date) / length) * length);
  const to = shiftDateKey(from, length - 1);
  return { from, to, payday: shiftDateKey(to, paydayAfter) };
}

/** The hourly rate on a day. Days before the first one use that one. */
export function rateOn(state: ShiftsState, date: string): number {
  const rates = [...state.rates].sort((a, b) => a.from.localeCompare(b.from));
  return (rates.filter((r) => r.from <= date).pop() ?? rates[0])?.hourly ?? 0;
}

/** A new rate from a date on; what was earned before it doesn't change. */
export function setRate(state: ShiftsState, hourly: number, from: string): ShiftsState {
  const id = `rate-${from}`;
  return { ...state, rates: [...state.rates.filter((r) => r.from !== from), { id, from, hourly }] };
}

/** With `now`, only what has been worked by then. */
function grossIn(state: ShiftsState, { from, to }: DateRange, now = Infinity): number {
  let sum = 0;
  for (const date of shiftDates(from, to)) {
    const { shifts, extraTime } = dayOf(state, date);
    const done = [...shifts.filter((s) => hasEnded(date, s, now)), ...(hasBegun(date, now) ? extraTime : [])];
    const minutes = done.reduce((all, s) => all + s.minutes, 0);
    if (minutes) sum += (minutes / 60) * rateOn(state, date);
  }
  return cents(sum);
}

/** How much of the last few paychecks was left after taxes, as 0 to 1. */
export function takeHomeShare(state: ShiftsState): number | null {
  if (!state.periods) return null;
  const length = state.periods.weeks * 7;
  const recent = state.paychecks
    .filter((p) => p.takeHome)
    .sort((a, b) => b.id.localeCompare(a.id))
    .map((p) => {
      const from = p.id.slice(paycheckId("").length);
      return { takeHome: p.takeHome!, gross: grossIn(state, { from, to: shiftDateKey(from, length - 1) }) };
    })
    .filter((p) => p.gross > 0)
    .slice(0, RECENT);
  if (recent.length === 0) return null;
  const sum = (key: "takeHome" | "gross") => recent.reduce((all, p) => all + p[key], 0);
  return Math.min(1, sum("takeHome") / sum("gross"));
}

/** What the work done so far brings in; null without an hourly rate. */
export function earnedIn(state: ShiftsState, range: DateRange, now = Date.now()): Pick<PeriodPay, "amount" | "beforeTaxes"> | null {
  if (state.rates.length === 0) return null;
  const share = takeHomeShare(state);
  return { amount: cents(grossIn(state, range, now) * (share ?? 1)), beforeTaxes: share === null };
}

export function periodPay(state: ShiftsState, period: PayPeriod): PeriodPay {
  const gross = grossIn(state, period);
  const share = takeHomeShare(state);
  const estimate = share === null ? null : cents(gross * share);
  const paid = state.paychecks.find((p) => p.id === paycheckId(period.from));
  return {
    gross,
    estimate,
    takeHome: paid?.takeHome,
    extras: paid?.extras,
    amount: paid?.takeHome ?? estimate ?? gross,
    beforeTaxes: paid?.takeHome === undefined && estimate === null,
  };
}

export interface MonthPay {
  /** By payday, not by when the hours were worked */
  periods: (PayPeriod & PeriodPay)[];
  total: number;
  extras: number;
  beforeTaxes: boolean;
}

/** What arrives in a month ("2030-02"); null until there's a rate and a pay period. */
export function monthPay(state: ShiftsState, month: string): MonthPay | null {
  if (!state.periods || state.rates.length === 0) return null;
  const periods: MonthPay["periods"] = [];
  let period = periodOf(state.periods, shiftDateKey(`${month}-01`, -state.periods.paydayAfter));
  while (period.payday.slice(0, 7) <= month) {
    if (period.payday.startsWith(month)) periods.push({ ...period, ...periodPay(state, period) });
    period = periodOf(state.periods, shiftDateKey(period.to, 1));
  }
  return {
    periods,
    total: cents(periods.reduce((sum, p) => sum + p.amount, 0)),
    extras: cents(periods.reduce((sum, p) => sum + (p.extras ?? 0), 0)),
    beforeTaxes: periods.some((p) => p.beforeTaxes),
  };
}

/** Records what a period really paid. Empty takes it out again. */
export function setPaycheck(state: ShiftsState, from: string, paid: Omit<Paycheck, "id">): ShiftsState {
  const id = paycheckId(from);
  const rest = state.paychecks.filter((p) => p.id !== id);
  const entry: Paycheck = {
    id,
    ...(paid.takeHome !== undefined && { takeHome: paid.takeHome }),
    ...(paid.extras !== undefined && { extras: paid.extras }),
  };
  return { ...state, paychecks: Object.keys(entry).length > 1 ? [...rest, entry] : rest };
}
