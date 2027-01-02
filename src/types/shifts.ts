/** Times are "HH:MM". An end at or before the start is on the next day. */
export interface ShiftHours {
  start: string;
  end: string;
  /** Unpaid break */
  breakMin?: number;
}

export type ShiftRepeat = "weekly" | "biweekly" | "monthly";

/** A regular shift. Changing one day never touches it, see ShiftException. */
export interface ShiftRule extends ShiftHours {
  id: string;
  /** Like Date.getDay(): Sunday is 0 */
  weekday: number;
  repeat: ShiftRepeat;
  /** For monthly ones: 1 to 4, or -1 for the last in the month */
  nth?: number;
  /** First day it applies (YYYY-MM-DD) */
  from: string;
  /** Last day it applies; missing when it goes on */
  until?: string;
  /** For every other week: any date it falls on, when that isn't the first after `from` */
  anchor?: string;
}

/** One day of a regular shift that is different. The id is `<rule id>@<date>`. */
export interface ShiftException {
  id: string;
  ruleId: string;
  date: string;
  /** Missing when the shift was dropped */
  hours?: ShiftHours;
}

export interface AddedShift extends ShiftHours {
  id: string;
  date: string;
  createdAt: number;
}

export interface TimeOff {
  id: string;
  from: string;
  /** Last day off */
  to: string;
  createdAt: number;
}

/** Worked outside a shift, such as staying late. */
export interface ExtraTime {
  id: string;
  date: string;
  minutes: number;
}

export interface HourlyRate {
  id: string;
  /** First day it applies */
  from: string;
  hourly: number;
}

export interface PayPeriods {
  /** First day of any pay period */
  start: string;
  weeks: number;
  /** Days between the end of a period and its payday */
  paydayAfter: number;
}

/** What really arrived for a pay period. The id is `pay-<first day of the period>`. */
export interface Paycheck {
  id: string;
  /** Take-home, without the extras below */
  takeHome?: number;
  /** Commission and bonuses, never part of an estimate */
  extras?: number;
}

/** `data/shifts.json` */
export interface ShiftsState {
  version: 1;
  updatedAt: number;
  rules: ShiftRule[];
  exceptions: ShiftException[];
  added: AddedShift[];
  timeOff: TimeOff[];
  extraTime: ExtraTime[];
  rates: HourlyRate[];
  paychecks: Paycheck[];
  periods?: PayPeriods;
  /** Ids from HOLIDAYS without regular shifts; Christmas and New Year when missing */
  holidays?: string[];
  /** Hours a week that shouldn't be passed */
  weekLimit?: number;
  /** Like Date.getDay(); Sunday when missing */
  weekStartsOn?: number;
}
