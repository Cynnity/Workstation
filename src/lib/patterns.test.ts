import { describe, expect, it } from "vitest";
import { emptyShifts, makeRule } from "./shifts";
import { shiftDateKey } from "./when";
import { enoughWeeks, findPatterns, MIN_WEEKS, patternText, weeklyNumbers, type MeasureId, type PatternData, type Week } from "./patterns";
import type { ExpenseEntry } from "@/types/budget";
import type { Mood } from "@/types/life";
import type { CompletedWorkout } from "@/types/workouts";

// A Wednesday
const TODAY = "2030-03-20";
const MONDAY = "2030-03-18";
const weeksAgo = (n: number, day = 0) => shiftDateKey(MONDAY, -7 * n + day);
const nothing = (): PatternData => ({ workouts: [], sessions: [], habits: [], expenses: [], shifts: emptyShifts(), moods: [], tripDays: [] });
const workout = (date: string) => ({ id: date, date }) as CompletedWorkout;
const spent = (date: string, amount: number) => ({ id: date + amount, date, amount }) as ExpenseEntry;
const values = (weeks: Week[], id: MeasureId) => weeks.map((w) => w.values[id]);

describe("numbers per week", () => {
  it("leaves out this week and the week it was first used in the middle of", () => {
    const workouts = [weeksAgo(3, 2), weeksAgo(2), weeksAgo(2, 3), weeksAgo(1), TODAY].map(workout);
    const weeks = weeklyNumbers({ ...nothing(), workouts }, TODAY);
    expect(weeks.map((w) => w.monday)).toEqual([weeksAgo(2), weeksAgo(1)]);
    expect(values(weeks, "workouts")).toEqual([2, 1]);
  });

  it("counts a week without workouts as zero, but not once they stopped being written down", () => {
    const workouts = [weeksAgo(5), weeksAgo(3)].map(workout);
    const expenses = [5, 4, 3, 2, 1].map((n) => spent(weeksAgo(n), 10));
    expect(values(weeklyNumbers({ ...nothing(), workouts, expenses }, TODAY), "workouts")).toEqual([1, 0, 1, undefined, undefined]);
  });

  it("doesn't take a week without written-down spending for a free one", () => {
    const expenses = [spent(weeksAgo(3), 20), spent(weeksAgo(3, 4), 5), spent(weeksAgo(1), 8)];
    const workouts = [3, 2, 1].map((n) => workout(weeksAgo(n)));
    expect(values(weeklyNumbers({ ...nothing(), expenses, workouts }, TODAY), "spending")).toEqual([25, undefined, 8]);
  });

  it("takes the share of habits that were planned", () => {
    const habit = { id: "h", name: "Read", weekdays: [1, 2, 3, 4], createdAt: new Date(`${weeksAgo(2)}T08:00:00`).getTime(), done: { [weeksAgo(2)]: true as const, [weeksAgo(2, 1)]: true as const } };
    expect(values(weeklyNumbers({ ...nothing(), habits: [habit] }, TODAY), "habits")).toEqual([0.5]);
  });

  it("needs a mood for three days of a week", () => {
    const mood = (date: string, m: Mood) => ({ id: date, mood: m });
    const moods = [mood(weeksAgo(2), 5), mood(weeksAgo(2, 1), 4), mood(weeksAgo(2, 2), 3), mood(weeksAgo(1), 1), mood(weeksAgo(1, 1), 1)];
    expect(values(weeklyNumbers({ ...nothing(), moods }, TODAY), "mood")).toEqual([4]);
  });

  it("adds up hours at work and focus time", () => {
    const shifts = { ...emptyShifts(), rules: [makeRule("r", weeksAgo(2), { weekday: 2, repeat: "weekly", start: "09:00", end: "13:00" })] };
    const sessions = [{ id: "a", kind: "focus" as const, date: weeksAgo(2), amount: 50 }, { id: "b", kind: "cards" as const, date: weeksAgo(2), amount: 99 }];
    const weeks = weeklyNumbers({ ...nothing(), shifts, sessions }, TODAY);
    expect(values(weeks, "shifts")).toEqual([240, 240]);
    expect(values(weeks, "focus")).toEqual([50, undefined]);
  });

  it("leaves out weeks on a trip, which are nothing like the others", () => {
    const workouts = [3, 2, 1].map((n) => workout(weeksAgo(n)));
    const weeks = weeklyNumbers({ ...nothing(), workouts, tripDays: [weeksAgo(2, 6)] }, TODAY);
    expect(weeks.map((w) => w.monday)).toEqual([weeksAgo(3), weeksAgo(1)]);
  });
});

const made = (a: number[], b: number[], ids: [MeasureId, MeasureId] = ["shifts", "spending"]): Week[] =>
  a.map((value, i) => ({ monday: weeksAgo(a.length - i), values: { [ids[0]]: value, [ids[1]]: b[i] } }));
const HOURS = [600, 1200, 900, 1500, 700, 1300, 800, 1400];

describe("patterns", () => {
  it("finds two things that go up together, and says how many weeks it's from", () => {
    const [pattern, ...others] = findPatterns(made(HOURS, HOURS.map((h) => h / 10)));
    expect(others).toEqual([]);
    expect(pattern).toMatchObject({ a: "shifts", b: "spending", together: true, weeks: 8, more: { weeks: 4, average: 135 }, less: { weeks: 4, average: 75 } });
  });

  it("finds one that goes down when the other goes up", () => {
    expect(findPatterns(made(HOURS, HOURS.map((h) => 300 - h / 10)))[0].together).toBe(false);
  });

  it("says nothing with too few weeks", () => {
    expect(MIN_WEEKS).toBe(8);
    expect(findPatterns(made(HOURS.slice(1), HOURS.slice(1)))).toEqual([]);
  });

  it("says nothing about a loose link", () => {
    expect(findPatterns(made(HOURS, [60, 90, 120, 100, 70, 65, 110, 80]))).toEqual([]);
  });

  it("says nothing when one of them never changes, or hardly", () => {
    expect(findPatterns(made(HOURS, HOURS.map(() => 50)))).toEqual([]);
    expect(findPatterns(made(HOURS, HOURS.map((h) => 1000 + h / 100)))).toEqual([]);
  });

  it("isn't fooled by one unusual week", () => {
    expect(findPatterns(made([600, 610, 590, 605, 595, 600, 610, 3000], [50, 48, 51, 52, 50, 49, 47, 900]))).toEqual([]);
  });

  it("only uses weeks that have both", () => {
    const weeks = made(HOURS, HOURS);
    delete weeks[0].values.spending;
    expect(findPatterns(weeks)).toEqual([]);
  });

  it("puts the clearest first", () => {
    const close = [61, 119, 92, 148, 80, 131, 70, 141];
    const weeks = HOURS.map((h, i): Week => ({ monday: weeksAgo(9 - i), values: { shifts: h, workouts: close[i], spending: h / 10 } }));
    expect(findPatterns(weeks)[0]).toMatchObject({ a: "shifts", b: "spending" });
  });

  it("finds hardly anything in numbers that have nothing to do with each other", () => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const ids: MeasureId[] = ["shifts", "workouts", "habits", "focus", "spending", "mood"];
    let found = 0;
    for (let run = 0; run < 200; run++) {
      const weeks = Array.from({ length: 12 }, (_, i): Week => ({ monday: weeksAgo(i), values: Object.fromEntries(ids.map((id) => [id, random()])) }));
      found += findPatterns(weeks).length;
    }
    // 15 pairs each time
    expect(found / (200 * 15)).toBeLessThan(0.02);
  });
});

it("says that it tends to go with, and never that it causes", () => {
  const [up] = findPatterns(made(HOURS, HOURS));
  const [down] = findPatterns(made(HOURS, HOURS.map((h) => 2000 - h), ["focus", "mood"]));
  expect(patternText(up)).toBe("More hours at work tend to go with more spending");
  expect(patternText(down)).toBe("More focus time tends to go with a lower mood");
});

it("counts how many weeks each part has", () => {
  expect(enoughWeeks(made(HOURS, HOURS.slice(0, 5)))).toMatchObject({ shifts: 8, spending: 5, mood: 0 });
});
