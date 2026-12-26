import { describe, expect, it } from "vitest";
import { habitRate, habitStreak, upcomingCountdowns } from "./life";
import type { Habit } from "@/types/life";

const TODAY = "2026-12-26"; // a Saturday
const habit = (weekdays: number[], ...dates: string[]): Habit => ({
  id: "h",
  name: "Read",
  weekdays,
  done: Object.fromEntries(dates.map((d) => [d, true as const])),
  createdAt: new Date("2026-12-20T09:00:00").getTime(),
});
const DAILY = [0, 1, 2, 3, 4, 5, 6];

describe("habits", () => {
  it("keeps a streak while today is still open", () => {
    expect(habitStreak(habit(DAILY, "2026-12-24", "2026-12-25"), TODAY)).toBe(2);
    expect(habitStreak(habit(DAILY, "2026-12-24", "2026-12-25", TODAY), TODAY)).toBe(3);
    expect(habitStreak(habit(DAILY, "2026-12-23"), TODAY)).toBe(0);
  });
  it("doesn't break a streak on days off", () => {
    const weekdays = habit([1, 3, 5], "2026-12-21", "2026-12-23", "2026-12-25");
    expect(habitStreak(weekdays, TODAY)).toBe(3);
  });
  it("counts the rate only since the habit started", () => {
    expect(habitRate(habit(DAILY, "2026-12-24", "2026-12-25"), TODAY)).toBeCloseTo(2 / 6);
    expect(habitRate({ ...habit(DAILY), createdAt: new Date(`${TODAY}T08:00`).getTime() }, TODAY)).toBeNull();
  });
});

it("orders countdowns and repeats yearly ones", () => {
  const list = upcomingCountdowns(
    [
      { id: "1", title: "Trip", date: "2027-04-10", yearly: false },
      { id: "2", title: "Birthday", date: "2000-01-02", yearly: true },
      { id: "3", title: "Past", date: "2026-12-25", yearly: false },
      { id: "4", title: "Leap", date: "2024-02-29", yearly: true },
    ],
    TODAY,
  );
  expect(list.map((c) => [c.title, c.next, c.daysLeft, c.years])).toEqual([
    ["Birthday", "2027-01-02", 7, 27],
    ["Leap", "2027-02-28", 64, 3],
    ["Trip", "2027-04-10", 105, undefined],
  ]);
});
