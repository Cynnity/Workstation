import { describe, expect, it } from "vitest";
import type { BudgetState } from "@/types/budget";
import type { ShiftsState } from "@/types/shifts";
import { incomeSource, withShiftIncome } from "./budget";
import { earnedIn, monthPay, periodOf, periodPay, rateOn, setPaycheck, setRate, takeHomeShare } from "./pay";
import { emptyShifts } from "./shifts";

// Every Friday, 8 hours, made-up pay
const base = (patch: Partial<ShiftsState> = {}): ShiftsState => ({
  ...emptyShifts(),
  rules: [{ id: "r", weekday: 5, repeat: "weekly", from: "2030-01-01", start: "09:00", end: "17:00" }],
  rates: [{ id: "rate-2030-01-01", from: "2030-01-01", hourly: 10 }],
  periods: { start: "2030-01-06", weeks: 2, paydayAfter: 6 },
  ...patch,
});

describe("pay periods", () => {
  const periods = { start: "2030-01-06", weeks: 2, paydayAfter: 6 };
  it("follow each other, before and after the one typed in", () => {
    expect(periodOf(periods, "2030-01-19")).toEqual({ from: "2030-01-06", to: "2030-01-19", payday: "2030-01-25" });
    expect(periodOf(periods, "2030-01-20").from).toBe("2030-01-20");
    expect(periodOf(periods, "2030-01-05")).toEqual({ from: "2029-12-23", to: "2030-01-05", payday: "2030-01-11" });
  });

  it("can put three paydays in a month", () => {
    const paydays = (month: string) => monthPay(base({ periods: { start: "2030-01-06", weeks: 2, paydayAfter: 13 } }), month)!.periods.map((p) => p.payday);
    expect(paydays("2030-03")).toEqual(["2030-03-01", "2030-03-15", "2030-03-29"]);
    expect(paydays("2030-02")).toEqual(["2030-02-01", "2030-02-15"]);
    expect(monthPay(base({ periods: { start: "2030-01-06", weeks: 2, paydayAfter: 13 } }), "2030-03")!.total).toBe(480);
  });
});

describe("the estimate", () => {
  const p = { from: "2030-01-20", to: "2030-02-02", payday: "2030-02-08" };

  it("is hours times the rate, with extra time", () => {
    expect(periodPay(base({ extraTime: [{ id: "x", date: "2030-01-22", minutes: 90 }] }), p)).toMatchObject({ gross: 175, estimate: null, amount: 175, beforeTaxes: true });
  });

  it("uses each day's own rate after a raise", () => {
    const s = setRate(base(), 12, "2030-02-01");
    expect(rateOn(s, "2030-01-31")).toBe(10);
    expect(periodPay(s, p).gross).toBe(8 * 10 + 8 * 12);
    // Typed again for the same day: replaced, not added
    expect(setRate(s, 13, "2030-02-01").rates).toHaveLength(2);
    // Days before the first rate still count
    expect(rateOn(s, "2029-06-01")).toBe(10);
  });

  it("takes off about what was taken off lately, and leaves bonuses out", () => {
    let s = base();
    expect(takeHomeShare(s)).toBeNull();
    s = setPaycheck(s, "2030-01-06", { takeHome: 128, extras: 500 });
    expect(takeHomeShare(s)).toBeCloseTo(0.8);
    expect(periodPay(s, p)).toMatchObject({ gross: 160, estimate: 128, amount: 128, beforeTaxes: false });
    expect(periodPay(s, { from: "2030-01-06", to: "2030-01-19", payday: "2030-01-25" })).toMatchObject({ takeHome: 128, extras: 500, amount: 128 });
    expect(monthPay(s, "2030-01")).toMatchObject({ extras: 500 });
  });

  it("only looks at the last three, and never expects more than was earned", () => {
    let s = setPaycheck(base(), "2029-12-23", { takeHome: 8 });
    for (const from of ["2030-01-06", "2030-01-20", "2030-02-03"]) s = setPaycheck(s, from, { takeHome: 144 });
    expect(takeHomeShare(s)).toBeCloseTo(0.9);
    expect(takeHomeShare(setPaycheck(base(), "2030-01-06", { takeHome: 900 }))).toBe(1);
  });

  it("forgets a paycheck that is cleared", () => {
    const s = setPaycheck(base(), "2030-01-06", { takeHome: 128 });
    expect(setPaycheck(s, "2030-01-06", {}).paychecks).toEqual([]);
  });

  it("needs a rate and pay periods", () => {
    expect(monthPay(base({ periods: undefined }), "2030-02")).toBeNull();
    expect(monthPay(base({ rates: [] }), "2030-02")).toBeNull();
  });
});

describe("the month's income in the budget", () => {
  const budget = (patch: Partial<BudgetState> = {}): BudgetState => ({
    version: 1, defaultIncome: 100, monthlyIncomeByMonth: {}, categories: [], recurringBills: [], expenses: [], updatedAt: 0, ...patch,
  });
  it("knows a typed number from one that came from the shifts", () => {
    expect(incomeSource(budget(), "2030-02")).toBe("none");
    expect(incomeSource(budget({ monthlyIncomeByMonth: { "2030-02": 900 } }), "2030-02")).toBe("typed");
    const linked = withShiftIncome(budget(), "2030-02", 320);
    expect(linked.monthlyIncomeByMonth["2030-02"]).toBe(320);
    expect(incomeSource(linked, "2030-02")).toBe("shifts");
    // Typed over it later, here or in an older version of the app
    expect(incomeSource({ ...linked, monthlyIncomeByMonth: { "2030-02": 500 } }, "2030-02")).toBe("typed");
  });
});

describe("earned so far", () => {
  const week = { from: "2030-02-03", to: "2030-02-09" };
  const at = (moment: string) => new Date(moment).getTime();

  it("counts a shift once it has ended", () => {
    expect(earnedIn(base(), week, at("2030-02-08T16:59:00"))).toEqual({ amount: 0, beforeTaxes: true });
    expect(earnedIn(base(), week, at("2030-02-08T17:00:00"))).toEqual({ amount: 80, beforeTaxes: true });
  });

  it("counts extra time from its own day on", () => {
    const s = base({ extraTime: [{ id: "x", date: "2030-02-05", minutes: 90 }] });
    expect(earnedIn(s, week, at("2030-02-04T12:00:00"))?.amount).toBe(0);
    expect(earnedIn(s, week, at("2030-02-05T12:00:00"))?.amount).toBe(15);
  });

  it("is take-home once a paycheck is known", () => {
    const s = setPaycheck(base(), "2030-01-06", { takeHome: 120 });
    expect(earnedIn(s, week, at("2030-02-10T00:00:00"))).toEqual({ amount: 60, beforeTaxes: false });
  });

  it("is unknown without an hourly rate", () => {
    expect(earnedIn(base({ rates: [] }), week)).toBeNull();
  });
});
