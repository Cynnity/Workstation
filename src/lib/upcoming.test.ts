import { describe, expect, it } from "vitest";
import type { WorkspaceItem } from "@/types/records";
import type { ShiftsState } from "@/types/shifts";
import { emptyShifts } from "./shifts";
import { comingUp, pickUpcoming } from "./upcoming";

const task = (id: string, date: string, patch: Partial<WorkspaceItem> = {}) =>
  ({ id, title: id, date, status: "To Do", tag: "Personal", ...patch }) as WorkspaceItem;
const shifts: ShiftsState = {
  ...emptyShifts(),
  rules: [{ id: "fri", weekday: 5, repeat: "weekly", from: "2030-01-01", start: "09:00", end: "17:00" }],
};
const at = (moment: string) => new Date(moment).getTime();
// A Wednesday
const now = at("2030-02-06T12:00:00");
const none = { shifts: emptyShifts(), tasks: [], countdowns: [] };

describe("coming up", () => {
  it("lists shifts, tasks and dates in order, late tasks first", () => {
    const list = comingUp(
      {
        shifts,
        tasks: [task("exam", "2030-02-09"), task("late", "2030-02-01"), task("done", "2030-02-07", { status: "Done" }), task("far", "2030-03-20")],
        countdowns: [{ id: "c", title: "Trip", date: "2030-02-20", yearly: false }],
      },
      now,
    );
    expect(list.map((i) => [i.kind, i.date])).toEqual([
      ["task", "2030-02-01"],
      ["shift", "2030-02-08"],
      ["task", "2030-02-09"],
      ["date", "2030-02-20"],
    ]);
    expect(list[0].late).toBe(true);
  });

  it("keeps a shift until it ends, and skips days off", () => {
    const first = (when: string, s = shifts) => comingUp({ ...none, shifts: s }, at(when))[0]?.date;
    expect(first("2030-02-08T16:59:00")).toBe("2030-02-08");
    expect(first("2030-02-08T17:00:00")).toBe("2030-02-15");
    expect(first("2030-02-06T12:00:00", { ...shifts, timeOff: [{ id: "o", from: "2030-02-07", to: "2030-02-12", createdAt: 1 }] })).toBeUndefined();
  });

  it("keeps an overnight shift from the day before", () => {
    const night = { ...shifts, rules: [{ ...shifts.rules[0], start: "22:00", end: "06:00" }] };
    expect(comingUp({ ...none, shifts: night }, at("2030-02-09T05:00:00"))[0]).toMatchObject({ kind: "shift", date: "2030-02-08" });
  });

  it("has the next payday", () => {
    const paid = { ...shifts, rates: [{ id: "r", from: "2030-01-01", hourly: 10 }], periods: { start: "2030-01-20", weeks: 2, paydayAfter: 6 } };
    expect(comingUp({ ...none, shifts: paid }, now).find((i) => i.kind === "payday")).toMatchObject({ date: "2030-02-08", amount: 160 });
  });
});

describe("what fits", () => {
  it("always has the next shift", () => {
    const tasks = Array.from({ length: 9 }, (_, i) => task(`t${i}`, "2030-02-07"));
    const shown = pickUpcoming(comingUp({ ...none, shifts, tasks }, now), 4);
    expect(shown).toHaveLength(4);
    expect(shown.filter((i) => i.kind === "shift")).toHaveLength(1);
  });

  it("isn't filled up by late tasks", () => {
    const late = Array.from({ length: 9 }, (_, i) => task(`t${i}`, "2030-01-07"));
    const shown = (tasks: WorkspaceItem[]) => pickUpcoming(comingUp({ ...none, tasks }, now), 4).map((i) => Boolean(i.late));
    const coming = [1, 2, 3].map((i) => task(`new${i}`, "2030-02-07"));
    expect(shown([...late, ...coming])).toEqual([true, true, false, false]);
    // With room to spare they can have it
    expect(shown([...late, coming[0]])).toEqual([true, true, true, false]);
  });
});
