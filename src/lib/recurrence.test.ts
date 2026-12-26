import { describe, expect, it } from "vitest";
import { nextOccurrence, patchTask, resetChecklist } from "./recurrence";
import { dueReminders, reminderAt } from "./reminders";
import type { WorkspaceItem } from "@/types/records";

const task = (patch: Partial<WorkspaceItem> = {}): WorkspaceItem => ({
  id: "t1",
  collection: "planner",
  title: "Water plants",
  date: "2026-06-05",
  status: "To Do",
  tag: "Personal",
  metric: "",
  excerpt: "",
  pageId: "t1",
  updatedAt: 0,
  ...patch,
});

describe("nextOccurrence", () => {
  it.each([
    ["2026-06-05", "daily", "2026-06-05", "2026-06-06"],
    ["2026-06-05", "weekdays", "2026-06-05", "2026-06-08"],
    ["2026-06-05", "weekly", "2026-06-05", "2026-06-12"],
    // Finished late: skips what was missed, keeps the weekday
    ["2026-06-05", "weekly", "2026-06-20", "2026-06-26"],
    // Finished early
    ["2026-06-05", "daily", "2026-06-01", "2026-06-06"],
    ["2026-01-31", "monthly", "2026-01-31", "2026-02-28"],
    ["2026-12-15", "monthly", "2026-12-15", "2027-01-15"],
  ] as const)("%s %s done on %s → %s", (date, rule, today, next) => {
    expect(nextOccurrence(date, rule, today)).toBe(next);
  });
});

describe("patchTask", () => {
  it("adds the next task once, with the same id on every device", () => {
    const items = [task({ repeat: "weekly" })];
    const first = patchTask(items, "t1", { status: "Done" }, "2026-06-05", 9);
    expect(first.created).toMatchObject({
      id: "t1-20260612",
      pageId: "t1-20260612",
      date: "2026-06-12",
      status: "To Do",
      seriesId: "t1",
    });
    const again = patchTask(first.items, "t1", { title: "x" }, "2026-06-05");
    expect(again.items).toHaveLength(2);

    const second = patchTask(first.items, "t1-20260612", { status: "Done" }, "2026-06-12");
    expect(second.created?.id).toBe("t1-20260619");
  });

  it("returns to the 31st after a short month", () => {
    let items = [task({ date: "2026-01-31", repeat: "monthly" })];
    const dates: string[] = [];
    for (let i = 0; i < 3; i++) {
      const open = items.find((t) => t.status !== "Done")!;
      const change = patchTask(items, open.id, { status: "Done" }, open.date);
      items = change.items;
      dates.push(change.created!.date);
    }
    expect(dates).toEqual(["2026-02-28", "2026-03-31", "2026-04-30"]);
  });

  it("withdraws an untouched next task when reopened, but keeps an edited one", () => {
    const done = patchTask([task({ repeat: "daily" })], "t1", { status: "Done" }, "2026-06-05");
    const reopened = patchTask(done.items, "t1", { status: "To Do" }, "2026-06-05");
    expect(reopened.withdrawnId).toBe("t1-20260606");
    expect(reopened.items).toHaveLength(1);

    const edited = patchTask(done.items, "t1-20260606", { title: "New" }, "2026-06-05");
    const kept = patchTask(edited.items, "t1", { status: "To Do" }, "2026-06-05");
    expect(kept.items).toHaveLength(2);
  });

  it("leaves ordinary tasks alone", () => {
    const change = patchTask([task()], "t1", { status: "Done" }, "2026-06-05");
    expect(change.items).toHaveLength(1);
    expect(change.created).toBeUndefined();
  });
});

it("unticks checklists for the next task", () => {
  expect(resetChecklist("- [x] a\n  - [X] b\n- [ ] c\ntext [x]")).toBe(
    "- [ ] a\n  - [ ] b\n- [ ] c\ntext [x]",
  );
});

describe("reminders", () => {
  const item = task({ time: "09:00", remindBefore: 30 });
  const at = new Date("2026-06-05T08:30:00").getTime();

  it("are due from the reminder time until a day later", () => {
    expect(reminderAt(item)).toBe(at);
    expect(dueReminders([item], at - 1)).toEqual([]);
    expect(dueReminders([item], at)).toHaveLength(1);
    expect(dueReminders([item], at + 25 * 3_600_000)).toEqual([]);
  });

  it("skip finished tasks and tasks without a time", () => {
    expect(dueReminders([{ ...item, status: "Done" }], at)).toEqual([]);
    expect(reminderAt({ ...item, time: undefined })).toBeNull();
  });
});
