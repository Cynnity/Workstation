import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { ShiftRule, ShiftsState } from "@/types/shifts";
import {
  changeRule,
  dayOf,
  dropDays,
  emptyShifts,
  formatHours,
  hoursIn,
  holidayOn,
  makeRule,
  moveDays,
  nextDates,
  paidMinutes,
  putBackDays,
  setDay,
  shiftDates,
  stopRule,
  weekOf,
  weeksOfMonth,
} from "./shifts";

// The clocks have to change somewhere for these tests
beforeAll(() => void vi.stubEnv("TZ", "America/New_York"));
afterAll(() => void vi.unstubAllEnvs());

const rule = (patch: Partial<ShiftRule> = {}): ShiftRule => ({
  id: "r1", weekday: 5, repeat: "weekly", from: "2030-01-01", start: "09:00", end: "17:00", ...patch,
});
const state = (patch: Partial<ShiftsState> = {}): ShiftsState => ({ ...emptyShifts(), ...patch });
const dates = (s: ShiftsState, from: string, to: string) => shiftDates(from, to).filter((d) => dayOf(s, d).shifts.length > 0);

describe("regular shifts", () => {
  it("come back every week from the first day on", () => {
    expect(dates(state({ rules: [rule({ from: "2030-02-06" })] }), "2030-02-01", "2030-02-28")).toEqual(["2030-02-08", "2030-02-15", "2030-02-22"]);
  });

  it("keep their every-other-week rhythm across New Year", () => {
    const s = state({ rules: [rule({ repeat: "biweekly", from: "2029-12-14" })] });
    expect(dates(s, "2029-12-01", "2030-02-01")).toEqual(["2029-12-14", "2029-12-28", "2030-01-11", "2030-01-25"]);
  });

  it("find the first Sunday, and the last one", () => {
    const sundays = (nth: number) => dates(state({ rules: [rule({ weekday: 0, repeat: "monthly", nth })] }), "2030-01-01", "2030-03-31");
    expect(sundays(1)).toEqual(["2030-01-06", "2030-02-03", "2030-03-03"]);
    expect(sundays(-1)).toEqual(["2030-01-27", "2030-02-24", "2030-03-31"]);
  });

  it("puts every day of an every-other-week schedule in the same weeks", () => {
    // Set up on a Wednesday, for Mondays and Fridays
    const input = { repeat: "biweekly" as const, start: "09:00", end: "17:00" };
    const rules = [1, 5].map((weekday) => makeRule(`r${weekday}`, "2030-02-06", { ...input, weekday }));
    expect(dates(state({ rules }), "2030-02-01", "2030-03-09")).toEqual(["2030-02-08", "2030-02-18", "2030-02-22", "2030-03-04", "2030-03-08"]);
  });

  it("tells which dates come next", () => {
    expect(nextDates(rule({ repeat: "biweekly", from: "2030-02-02" }), "2030-01-01", 2)).toEqual(["2030-02-08", "2030-02-22"]);
  });
});

describe("changing a regular shift from a date on", () => {
  it("leaves the weeks before it alone", () => {
    const s = changeRule(state({ rules: [rule()] }), "r1", "2030-02-11", { ...rule(), start: "12:00", end: "20:00" }, "r2");
    expect(dayOf(s, "2030-02-08").shifts[0]).toMatchObject({ start: "09:00", kind: "regular" });
    expect(dayOf(s, "2030-02-15").shifts).toHaveLength(1);
    expect(dayOf(s, "2030-02-15").shifts[0]).toMatchObject({ start: "12:00", kind: "regular" });
  });

  it("doesn't swap the weeks of an every-other-week shift", () => {
    // On the 1st, 15th and 29th; the change starts in the week off
    const old = rule({ repeat: "biweekly", from: "2030-02-01" });
    const change = (weekday: number) => changeRule(state({ rules: [old] }), "r1", "2030-02-04", { ...old, weekday, start: "10:00" }, "r2");
    expect(dates(change(5), "2030-02-01", "2030-03-02")).toEqual(["2030-02-01", "2030-02-15", "2030-03-01"]);
    // Moved to Thursday of the same weeks
    expect(dates(change(4), "2030-02-01", "2030-03-02")).toEqual(["2030-02-01", "2030-02-14", "2030-02-28"]);
  });

  it("corrects it everywhere when the date is its first day", () => {
    const s = changeRule(state({ rules: [rule()] }), "r1", "2030-01-01", { ...rule(), start: "10:00" }, "r2");
    expect(s.rules).toEqual([rule({ start: "10:00" })]);
  });

  it("can stop it, or take it out when it never started", () => {
    const s = state({ rules: [rule()] });
    expect(dates(stopRule(s, "r1", "2030-01-15"), "2030-01-01", "2030-02-28")).toEqual(["2030-01-04", "2030-01-11"]);
    expect(stopRule(s, "r1", "2030-01-01").rules).toEqual([]);
  });

  it("never extends a shift that had already ended", () => {
    const s = state({ rules: [rule({ until: "2030-01-20" })] });
    expect(stopRule(s, "r1", "2030-03-01").rules[0].until).toBe("2030-01-20");
    expect(changeRule(s, "r1", "2030-01-10", { ...rule(), start: "10:00" }, "r2").rules[1].until).toBe("2030-01-20");
  });
});

describe("one-off changes", () => {
  const base = state({ rules: [rule()] });

  it("drop or change one day and leave the rule as it is", () => {
    const dropped = setDay(base, "r1", "2030-02-08", undefined);
    expect(dayOf(dropped, "2030-02-08")).toMatchObject({ shifts: [], changed: true, dropped: [{ ruleId: "r1" }] });
    const moved = setDay(dropped, "r1", "2030-02-08", { start: "10:00", end: "14:00" });
    expect(dayOf(moved, "2030-02-08").shifts).toMatchObject([{ start: "10:00", minutes: 240, kind: "changed" }]);
    expect(moved.exceptions.map((e) => e.id)).toEqual(["r1@2030-02-08"]);
    expect(moved.rules).toBe(base.rules);
    expect(dayOf(moved, "2030-02-15").changed).toBe(false);
  });

  it("go away when a day gets its usual hours back", () => {
    const moved = setDay(base, "r1", "2030-02-08", { start: "10:00", end: "14:00" });
    expect(setDay(moved, "r1", "2030-02-08", { start: "09:00", end: "17:00" }).exceptions).toEqual([]);
    expect(setDay(moved, "r1", "2030-02-08", "usual").exceptions).toEqual([]);
  });

  it("add a shift on an empty day", () => {
    const s = { ...base, added: [{ id: "a", date: "2030-02-09", start: "09:00", end: "12:00", createdAt: 1 }] };
    expect(dayOf(s, "2030-02-09")).toMatchObject({ changed: true, shifts: [{ kind: "added", minutes: 180 }] });
  });
});

describe("time off", () => {
  it("removes shifts, except one added afterwards", () => {
    const s = state({
      rules: [rule()],
      timeOff: [{ id: "o", from: "2030-02-08", to: "2030-02-16", createdAt: 5 }],
      added: [
        { id: "before", date: "2030-02-09", start: "09:00", end: "12:00", createdAt: 1 },
        { id: "after", date: "2030-02-10", start: "09:00", end: "12:00", createdAt: 9 },
      ],
    });
    expect(dates(s, "2030-02-01", "2030-02-28")).toEqual(["2030-02-01", "2030-02-10", "2030-02-22"]);
    expect(dayOf(s, "2030-02-08")).toMatchObject({ changed: true, timeOff: { id: "o" } });
    expect(dayOf(s, "2030-02-07").timeOff).toBeUndefined();
  });
});

describe("hours", () => {
  it("counts overnight shifts and takes the break off", () => {
    expect(paidMinutes("2030-02-08", { start: "22:00", end: "06:00", breakMin: 30 })).toBe(450);
    expect(paidMinutes("2030-02-08", { start: "16:00", end: "00:00" })).toBe(480);
    expect(paidMinutes("2030-02-08", { start: "09:00", end: "09:15", breakMin: 30 })).toBe(0);
  });

  it("counts the real hours when the clocks change", () => {
    const night = { start: "22:00", end: "06:00" };
    expect(paidMinutes("2030-03-09", night)).toBe(7 * 60);
    expect(paidMinutes("2030-11-02", night)).toBe(9 * 60);
    expect(paidMinutes("2030-03-10", { start: "09:00", end: "17:00" })).toBe(8 * 60);
  });

  it("knows an overnight shift belongs to the day it starts, and isn't worked until it ends", () => {
    const s = state({ rules: [rule({ start: "22:00", end: "06:00" })] });
    const at = (iso: string) => new Date(iso).getTime();
    expect(hoursIn(s, "2030-02-08", "2030-02-08", at("2030-02-09T05:00:00"))).toEqual({ scheduled: 480, extra: 0, worked: 0, total: 480 });
    expect(hoursIn(s, "2030-02-08", "2030-02-08", at("2030-02-09T06:00:00")).worked).toBe(480);
    expect(hoursIn(s, "2030-02-09", "2030-02-09", at("2030-02-10T06:00:00")).total).toBe(0);
  });

  it("adds extra time to what was worked, not to the schedule", () => {
    const s = state({ rules: [rule()], extraTime: [{ id: "x", date: "2030-02-08", minutes: 45 }] });
    expect(hoursIn(s, "2030-02-03", "2030-02-09", new Date("2030-02-20T00:00:00").getTime())).toEqual({ scheduled: 480, extra: 45, worked: 525, total: 525 });
    expect(dayOf(s, "2030-02-08").changed).toBe(true);
    // Entered ahead of time
    expect(hoursIn(s, "2030-02-03", "2030-02-09", new Date("2030-02-07T12:00:00").getTime())).toMatchObject({ extra: 45, worked: 0 });
  });

  it("reads well", () => {
    expect([480, 450, 465, 0].map(formatHours)).toEqual(["8 h", "7.5 h", "7.75 h", "0 h"]);
  });
});

describe("weeks", () => {
  it("start on the day you choose", () => {
    expect(weekOf("2030-02-08", 0)).toEqual({ from: "2030-02-03", to: "2030-02-09" });
    expect(weekOf("2030-02-08", 6)).toEqual({ from: "2030-02-02", to: "2030-02-08" });
  });

  it("cover the whole month, also when the clocks change in it", () => {
    const weeks = weeksOfMonth("2030-03", 0);
    expect(weeks[0].from).toBe("2030-02-24");
    expect(weeks[5].to).toBe("2030-04-06");
    expect(weeks).toHaveLength(6);
  });
});

describe("holidays", () => {
  // Every day of the week
  const rules = [0, 1, 2, 3, 4, 5, 6].map((weekday) => rule({ id: `r${weekday}`, weekday, from: "2029-01-01" }));
  const s = state({ rules });

  it("fall on the right dates", () => {
    const all = ["new-year", "easter", "memorial", "july-4", "labor", "thanksgiving", "christmas-eve", "christmas", "new-years-eve"];
    const names = shiftDates("2027-01-01", "2027-12-31").flatMap((d) => (holidayOn({ holidays: all }, d) ? [d] : []));
    expect(names).toEqual(["2027-01-01", "2027-03-28", "2027-05-31", "2027-07-04", "2027-09-06", "2027-11-25", "2027-12-24", "2027-12-25", "2027-12-31"]);
  });

  it("are off for Christmas and New Year, with their eves, unless chosen otherwise", () => {
    expect(shiftDates("2029-12-22", "2030-01-03").filter((d) => !dates(s, d, d).length)).toEqual(["2029-12-24", "2029-12-25", "2029-12-31", "2030-01-01"]);
    expect(dates(state({ rules, holidays: [] }), "2029-12-25", "2029-12-25")).toHaveLength(1);
    expect(dayOf(s, "2029-12-25")).toMatchObject({ holiday: "Christmas Day", changed: true, shifts: [] });
    expect(hoursIn(s, "2029-12-25", "2029-12-25").total).toBe(0);
  });

  it("can be worked on one day, and taken off again", () => {
    const works = setDay(s, "r2", "2029-12-25", "usual");
    expect(dayOf(works, "2029-12-25").shifts).toMatchObject([{ start: "09:00", minutes: 480 }]);
    expect(dates(works, "2029-12-24", "2029-12-24")).toEqual([]);
    expect(setDay(works, "r2", "2029-12-25", undefined).exceptions).toEqual([]);
    const shorter = setDay(s, "r2", "2029-12-25", { start: "09:00", end: "12:00" });
    expect(dayOf(shorter, "2029-12-25").shifts).toMatchObject([{ minutes: 180, kind: "changed" }]);
  });

  it("don't touch a shift added on purpose, or days without one", () => {
    const added = [{ id: "a", date: "2029-12-25", start: "09:00", end: "12:00", createdAt: 1 }];
    expect(dates(state({ rules, added }), "2029-12-25", "2029-12-25")).toHaveLength(1);
    expect(dayOf(state(), "2029-12-25").changed).toBe(false);
  });
});

describe("several days at once", () => {
  const s = state({
    rules: [rule({ id: "thu", weekday: 4 }), rule({ id: "fri" })],
    added: [{ id: "a", date: "2030-02-09", start: "10:00", end: "12:00", createdAt: 1 }],
  });
  const ids = () => {
    let n = 0;
    return () => `new${++n}`;
  };

  it("drops every kind of shift, and puts regular ones back", () => {
    const week = ["2030-02-07", "2030-02-08", "2030-02-09"];
    const dropped = dropDays(s, week);
    expect(dates(dropped, "2030-02-03", "2030-02-16")).toEqual(["2030-02-14", "2030-02-15"]);
    expect(dates(putBackDays(dropped, week), "2030-02-03", "2030-02-09")).toEqual(["2030-02-07", "2030-02-08"]);
  });

  it("moves them all by the same number of days", () => {
    const moved = moveDays(s, ["2030-02-08", "2030-02-09"], 2, ids(), 5);
    expect(dates(moved, "2030-02-03", "2030-02-16")).toEqual(["2030-02-07", "2030-02-10", "2030-02-11", "2030-02-14", "2030-02-15"]);
    expect(dayOf(moved, "2030-02-10").shifts).toMatchObject([{ start: "09:00", end: "17:00", kind: "added" }]);
    expect(hoursIn(moved, "2030-02-03", "2030-02-16").total).toBe(hoursIn(s, "2030-02-03", "2030-02-16").total);
  });

  it("doesn't count a day twice when days move onto each other", () => {
    const moved = moveDays(s, ["2030-02-07", "2030-02-08"], 1, ids(), 5);
    expect(dayOf(moved, "2030-02-08")).toMatchObject({ dropped: [], shifts: [{ kind: "regular" }] });
    expect(dates(moved, "2030-02-07", "2030-02-07")).toEqual([]);
    expect(dayOf(moved, "2030-02-09").shifts).toHaveLength(2);
  });

  it("still counts on a day that is time off", () => {
    const off = { ...s, timeOff: [{ id: "o", from: "2030-02-11", to: "2030-02-12", createdAt: 3 }] };
    expect(dates(moveDays(off, ["2030-02-08"], 3, ids(), 5), "2030-02-11", "2030-02-11")).toHaveLength(1);
  });
});
