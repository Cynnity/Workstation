import { afterEach, describe, expect, it } from "vitest";
import { parseCalendar, mergeDueItems } from "./canvasImport";
import { localWhen, momentIn, schoolClock, withLocalWhen, withMovedDue } from "./dueTime";
import { patchTask } from "./recurrence";
import type { WorkspaceItem } from "@/types/records";

declare const process: { env: Record<string, string | undefined> };

const home = process.env.TZ;
const goTo = (zone: string | undefined) => {
  if (zone === undefined) delete process.env.TZ;
  else process.env.TZ = zone;
};
afterEach(() => goTo(home));

const FLORIDA = "America/New_York";
const JAPAN = "Asia/Tokyo";
const file = [
  "BEGIN:VCALENDAR",
  "BEGIN:VEVENT", "UID:event-assignment-1", "DTSTART;VALUE=DATE;VALUE=DATE:20270415", "SUMMARY:Essay [ENG 1]", "END:VEVENT",
  "BEGIN:VEVENT", "UID:event-assignment-override-2", "DTSTART;VALUE=DATE:20270115", "SUMMARY:Quiz [BIO 1]", "END:VEVENT",
  "BEGIN:VEVENT", "UID:event-calendar-event-3", "DTSTART;VALUE=DATE:20270416", "SUMMARY:No class [ENG 1]", "END:VEVENT",
  "END:VCALENDAR",
].join("\r\n");
const imported = () => mergeDueItems([], parseCalendar(file), "2027-01-01").tasks;
const find = (list: WorkspaceItem[], title: string) => withLocalWhen(list.find((t) => t.title === title)!);

describe("deadlines across time zones", () => {
  it.each([[FLORIDA, JAPAN], [JAPAN, FLORIDA]])("added in %s reads right in both places", (addedIn) => {
    goTo(addedIn);
    const tasks = imported();
    goTo(FLORIDA);
    expect(find(tasks, "Essay")).toMatchObject({ date: "2027-04-15", time: "23:59" });
    expect(find(tasks, "Quiz")).toMatchObject({ date: "2027-01-15", time: "23:59" });
    expect(schoolClock(find(tasks, "Essay"))).toBeNull();
    goTo(JAPAN);
    // Summer time in Florida makes it an hour less
    expect(find(tasks, "Essay")).toMatchObject({ date: "2027-04-16", time: "12:59" });
    expect(find(tasks, "Quiz")).toMatchObject({ date: "2027-01-16", time: "13:59" });
    expect(schoolClock(find(tasks, "Quiz"))).toMatch(/Fri.*11:59.*ET/);
    // A day off is a day off anywhere
    expect(find(tasks, "No class")).toMatchObject({ date: "2027-04-16" });
    expect(find(tasks, "No class").time).toBeUndefined();
  });

  it("isn't changed by adding the same file again somewhere else", () => {
    goTo(FLORIDA);
    const tasks = imported();
    goTo(JAPAN);
    expect(mergeDueItems(tasks, parseCalendar(file), "2027-01-01")).toMatchObject({ added: 0, changed: 0 });
  });

  it("gives the exact moment to tasks added before", () => {
    goTo(FLORIDA);
    const old = imported().map((t) => ({ ...t, dueAt: undefined, time: undefined, status: "Done" }));
    const { tasks, changed } = mergeDueItems(old, parseCalendar(file), "2027-01-01");
    expect(changed).toBe(2);
    expect(find(tasks, "Essay")).toMatchObject({ time: "23:59", status: "Done" });
  });

  it("follows a change made while away", () => {
    goTo(FLORIDA);
    const tasks = imported();
    goTo(JAPAN);
    const id = find(tasks, "Quiz").id;
    const done = patchTask(tasks, id, { status: "Done" }, "2027-01-10").items;
    expect(find(done, "Quiz").dueAt).toBe(find(tasks, "Quiz").dueAt);
    const moved = patchTask(tasks, id, { date: "2027-01-17" }, "2027-01-10").items;
    goTo(FLORIDA);
    expect(find(moved, "Quiz")).toMatchObject({ date: "2027-01-16", time: "23:59" });
    const untimed = patchTask(tasks, id, { time: undefined }, "2027-01-10").items;
    expect(find(untimed, "Quiz").dueAt).toBeUndefined();
  });

  it("handles the days the clocks change", () => {
    expect(momentIn(FLORIDA, "2027-03-14", "23:59")).toBe(Date.UTC(2027, 2, 15, 3, 59));
    expect(momentIn(FLORIDA, "2027-03-13", "23:59")).toBe(Date.UTC(2027, 2, 14, 4, 59));
    expect(momentIn(FLORIDA, "2027-11-07", "23:59")).toBe(Date.UTC(2027, 10, 8, 4, 59));
    const plain = { date: "2027-01-01" } as WorkspaceItem;
    expect(withLocalWhen(plain)).toBe(plain);
    expect(withMovedDue(plain, plain)).toBe(plain);
    goTo(JAPAN);
    expect(localWhen(Date.UTC(2027, 0, 1, 15, 5))).toEqual({ date: "2027-01-02", time: "00:05" });
  });
});
