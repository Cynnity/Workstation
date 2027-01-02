import { describe, expect, it } from "vitest";
import {
  getCurrentTripStatus,
  getAgenda,
  getRecapWeek,
  getTripStatus,
  getUpcomingBills,
  getWeekRecap,
  suggestWorkout,
} from "./today";
import type { ExpenseEntry, RecurringBill } from "@/types/budget";
import type { WorkspaceItem } from "@/types/records";
import type { TripDay } from "@/types/trip";
import type { CompletedWorkout, WorkoutTemplate } from "@/types/workouts";

const task = (id: string, date: string, extra: Partial<WorkspaceItem> = {}) =>
  ({ id, title: id, date, status: "To Do", ...extra }) as WorkspaceItem;
const day = (date: string) => ({ id: date, date, stops: [] }) as unknown as TripDay;
const done = (name: string, date: string, prCount = 0) =>
  ({ id: name + date, name, date, prCount, finishedAt: 0 }) as CompletedWorkout;
const spend = (date: string, amount: number, categoryId = "a") =>
  ({ id: date, date, amount, categoryId }) as ExpenseEntry;
const bill = (name: string, dueDay: number, active = true) =>
  ({ id: name, name, dueDay, active, amount: 1 }) as RecurringBill;

describe("getAgenda", () => {
  it("sorts by time with finished tasks last", () => {
    const agenda = getAgenda(
      [
        task("none", "2026-12-26"),
        task("late", "2026-12-26", { time: "18:00" }),
        task("early", "2026-12-26", { time: "08:00" }),
        task("finished", "2026-12-26", { time: "07:00", status: "Done" }),
        task("old", "2026-12-20"),
        task("old-done", "2026-12-20", { status: "Done" }),
        task("next", "2026-12-27"),
      ],
      "2026-12-26",
    );
    expect(agenda.today.map((t) => t.id)).toEqual(["early", "late", "none", "finished"]);
    expect(agenda.overdue.map((t) => t.id)).toEqual(["old"]);
    expect(agenda.tomorrow.map((t) => t.id)).toEqual(["next"]);
  });
});

describe("suggestWorkout", () => {
  const templates = ["Push", "Pull", "Legs"].map(
    (name) => ({ id: name, name }) as WorkoutTemplate,
  );
  const next = (...history: CompletedWorkout[]) =>
    suggestWorkout(templates, history)?.name;

  it("follows the template order at first", () => {
    expect(next()).toBe("Push");
    expect(next(done("Push", "2026-12-24"))).toBe("Pull");
    expect(next(done("Legs", "2026-12-24"))).toBe("Push");
  });

  it("repeats what came next last time", () => {
    expect(
      next(
        done("Push", "2026-12-20"),
        done("Legs", "2026-12-22"),
        done("Push", "2026-12-24"),
      ),
    ).toBe("Legs");
  });

  it("ignores workouts without a template and handles repeats", () => {
    expect(next(done("Beach run", "2026-12-25"), done("Push", "2026-12-24"))).toBe("Pull");
    expect(next(done("Push", "2026-12-24"), done("Push", "2026-12-23"))).toBe("Pull");
    expect(suggestWorkout([], [])).toBeNull();
  });
});

describe("getUpcomingBills", () => {
  it("crosses into next month and shortens to its last day", () => {
    const due = getUpcomingBills(
      [bill("rent", 1), bill("card", 31), bill("gym", 15), bill("off", 1, false)],
      "2026-12-28",
    );
    expect(due.map((d) => [d.bill.name, d.date])).toEqual([
      ["card", "2026-12-31"],
      ["rent", "2027-01-01"],
    ]);
    expect(getUpcomingBills([bill("card", 31)], "2027-02-25")[0].date).toBe("2027-02-28");
  });
  it("leaves out what was ticked as paid, but not next month's", () => {
    const rent = { ...bill("rent", 30), paid: { "2030-04": true as const } };
    expect(getUpcomingBills([rent], "2030-04-28")).toEqual([]);
    expect(getUpcomingBills([rent], "2030-05-28")).toHaveLength(1);
  });
});

describe("getTripStatus", () => {
  const days = [day("2027-04-10"), day("2027-04-11"), day("2027-04-14"), day("")];
  it("knows before, during, gaps and after", () => {
    expect(getTripStatus(days, "2027-04-08")).toMatchObject({ phase: "before", daysLeft: 2 });
    expect(getTripStatus(days, "2027-04-11")).toMatchObject({ phase: "during", day: days[1] });
    expect(getTripStatus(days, "2027-04-12")).toMatchObject({ phase: "gap", day: days[2] });
    expect(getTripStatus(days, "2027-04-15")).toEqual({ phase: "after" });
    expect(getTripStatus([day("")], "2027-04-15")).toBeNull();
  });
  it("goes by the clock of the device, also before landing in Japan", () => {
    const now = new Date(2027, 3, 11, 23, 30).getTime();
    expect(getCurrentTripStatus(days, now)).toMatchObject({ phase: "during", day: days[1] });
  });
});

describe("week recap", () => {
  it("runs Monday to Sunday and stays up on Monday", () => {
    expect(getRecapWeek("2026-12-26")).toEqual({
      start: "2026-12-21", end: "2026-12-27", complete: false,
    });
    expect(getRecapWeek("2026-12-27").complete).toBe(true);
    expect(getRecapWeek("2026-12-28")).toEqual({
      start: "2026-12-21", end: "2026-12-27", complete: true,
    });
  });

  it("compares an unfinished week with the same days before", () => {
    const today = "2026-12-23";
    const recap = getWeekRecap(getRecapWeek(today), today, {
      tasks: [
        task("a", "2026-12-22", { status: "Done" }),
        task("b", "2026-12-23"),
        task("later", "2026-12-25"),
      ],
      journal: [task("j", "2026-12-21")],
      expenses: [
        spend("2026-12-21", 10, "a"),
        spend("2026-12-22", 30, "b"),
        spend("2026-12-16", 25),
        spend("2026-12-18", 99),
      ],
      history: [done("Push", "2026-12-22", 2), done("Pull", "2026-12-20", 1)],
      activity: { "2026-12-21": 2, "2026-12-22": 0, "2026-12-14": 5 },
    });
    expect(recap).toEqual({
      tasksDone: 1, tasksLeft: 1, spent: 40, spentBefore: 25, topCategoryId: "b",
      workouts: 1, personalRecords: 2, journalEntries: 1, activeDays: 1,
    });
  });
});
