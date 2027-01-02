import { expect, it } from "vitest";
import type { HubClass } from "@/types/hub";
import type { WorkspaceItem } from "@/types/records";
import {
  afterDue,
  blocksOn,
  changeBack,
  classFor,
  dueOn,
  fillDay,
  formatLength,
  inLanes,
  isGym,
  leftovers,
  planPatch,
  runLate,
  soonOnes,
  slotOf,
  unplanPatch,
  visibleHours,
  waitPatch,
  waitingTasks,
  type Block,
} from "./dayPlan";
import { patchTask } from "./recurrence";
import { dueReminders, reminderAt, reminderText } from "./reminders";
import { emptyShifts, makeRule } from "./shifts";
import { getAgenda, taskWhen } from "./today";
import { dayInText, formatClock } from "./when";

const TODAY = "2030-01-09"; // a Wednesday
const HOURS = { start: 8 * 60, end: 22 * 60 };
const task = (id: string, rest: Partial<WorkspaceItem> = {}): WorkspaceItem => ({
  id,
  collection: "planner",
  title: id,
  date: TODAY,
  status: "To Do",
  tag: "School",
  metric: "",
  excerpt: "",
  pageId: id,
  updatedAt: 0,
  ...rest,
});
const course = (id: string, name: string, rest: Partial<HubClass> = {}): HubClass => ({
  id,
  name,
  days: [3],
  start: "10:00",
  end: "11:15",
  ...rest,
});
const at = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));
const busy = (start: string, end: string) => ({ start: at(start), end: at(end) });

it("never changes when a Canvas task is due", () => {
  const essay = task("canvas-essay", { date: "2030-01-11", time: "23:59", dueAt: 123 });
  expect(slotOf(essay)).toBeNull();
  const patch = planPatch(essay, TODAY, at("16:00"));
  expect(patch).toEqual({ plannedAt: "2030-01-09T16:00" });
  const planned = { ...essay, ...patch, minutes: 45 };
  expect(slotOf(planned)).toEqual({ date: TODAY, start: at("16:00"), end: at("16:45") });
  expect(unplanPatch(planned)).toEqual({ plannedAt: undefined });
});

it("shows your own tasks at their time, and moving one changes it", () => {
  const gym = task("gym", { time: "18:00" });
  expect(slotOf(gym)).toEqual({ date: TODAY, start: at("18:00"), end: at("18:30") });
  expect(planPatch(gym, "2030-01-10", at("07:15"))).toEqual({ date: "2030-01-10", time: "07:15", plannedAt: undefined });
  expect(unplanPatch(gym)).toEqual({ time: undefined });
});

it("keeps the date of a task without a time, which may be when it's due", () => {
  expect(planPatch(task("read", { date: "2030-01-11" }), TODAY, at("09:00"))).toEqual({ plannedAt: "2030-01-09T09:00" });
});

it("moves a repeating task on that day only", () => {
  const gym = task("gym", { time: "18:00", repeat: "daily", remindBefore: 30 });
  const patch = planPatch(gym, TODAY, at("19:00"));
  expect(patch).toEqual({ plannedAt: "2030-01-09T19:00" });
  expect(unplanPatch(gym)).toBeNull();
  const { items } = patchTask([{ ...gym, ...patch }], "gym", { status: "Done" }, TODAY, 1);
  expect(items[0]).toMatchObject({ date: "2030-01-10", time: "18:00", status: "To Do" });
  expect(items[0].plannedAt).toBeUndefined();
});

it("follows a time that is typed in later", () => {
  const planned = task("call", { time: "18:00", repeat: "daily", plannedAt: "2030-01-09T19:00" });
  expect(patchTask([planned], "call", { time: "12:00" }, TODAY, 1).items[0].plannedAt).toBeUndefined();
  const essay = task("canvas-1", { date: "2030-01-11", time: "23:59", dueAt: 5, plannedAt: "2030-01-09T19:00" });
  expect(patchTask([essay], "canvas-1", { date: "2030-01-12" }, TODAY, 1).items[0].plannedAt).toBe("2030-01-09T19:00");
});

it("reminds before the planned time of your own task, and before the due time of schoolwork", () => {
  const gym = task("gym", { time: "18:00", repeat: "daily", remindBefore: 30, plannedAt: "2030-01-09T19:00" });
  expect(reminderAt(gym)).toBe(new Date("2030-01-09T18:30:00").getTime());
  expect(dueReminders([gym], new Date("2030-01-09T18:31:00").getTime())).toHaveLength(1);
  const essay = task("canvas-1", { time: "23:00", remindBefore: 60, plannedAt: "2030-01-09T10:00" });
  expect(reminderAt(essay)).toBe(new Date("2030-01-09T22:00:00").getTime());
});

it("lists what still needs a time, nearest due date first", () => {
  const items = [
    task("later", { date: "2030-01-20" }),
    task("soon", { date: "2030-01-10" }),
    task("done", { status: "Done" }),
    task("timed", { time: "12:00" }),
    task("planned", { plannedAt: "2030-01-10T10:00" }),
    task("next week's", { date: "2030-01-16", repeat: "weekly" }),
    task("late", { date: "2030-01-02" }),
  ];
  expect(waitingTasks(items, TODAY).map((i) => i.id)).toEqual(["late", "soon", "later"]);
});

it("asks about planned tasks of earlier days that weren't finished", () => {
  const items = [
    task("missed", { plannedAt: "2030-01-08T10:00", date: "2030-01-11" }),
    task("finished", { plannedAt: "2030-01-08T10:00", status: "Done" }),
    task("old call", { date: "2030-01-07", time: "10:00" }),
    task("no time", { date: "2030-01-07" }),
    task("today", { plannedAt: "2030-01-09T10:00" }),
  ];
  expect(leftovers(items, TODAY).map((i) => i.id)).toEqual(["old call", "missed"]);
});

it("puts classes, shifts and tasks of a day together", () => {
  const shifts = {
    ...emptyShifts(),
    rules: [
      makeRule("day", "2030-01-01", { weekday: 3, repeat: "weekly", start: "13:00", end: "17:00" }),
      makeRule("night", "2030-01-01", { weekday: 2, repeat: "weekly", start: "22:00", end: "02:00" }),
    ],
  };
  const blocks = blocksOn(TODAY, {
    tasks: [task("essay", { plannedAt: "2030-01-09T18:00", minutes: 60 }), task("other day", { plannedAt: "2030-01-10T18:00" })],
    classes: [course("bio", "Biology"), course("art", "Art", { days: [1] })],
    shifts,
  });
  expect(blocks.map((b) => [b.kind, b.title, b.start, b.end])).toEqual([
    ["shift", "Work", 0, 120],
    ["class", "Biology", 600, 675],
    ["shift", "Work", 780, 1020],
    ["task", "essay", 1080, 1140],
  ]);
  // The night shift of the day before runs until midnight there
  expect(blocksOn("2030-01-08", { tasks: [], classes: [], shifts })[0]).toMatchObject({ start: 1320, end: 1440 });
});

it("puts blocks at the same time next to each other", () => {
  const block = (key: string, start: string, end: string) => ({ key, ...busy(start, end) }) as Block;
  const lanes = inLanes([block("a", "09:00", "11:00"), block("b", "10:00", "10:30"), block("c", "10:30", "11:30"), block("d", "12:00", "13:00")]);
  expect(lanes.map((b) => [b.key, b.lane, b.lanes])).toEqual([["a", 0, 2], ["b", 1, 2], ["c", 1, 2], ["d", 0, 1]]);
});

it("shows whole hours around your day and everything outside it", () => {
  expect(visibleHours([], HOURS)).toEqual({ from: 480, to: 1320 });
  expect(visibleHours([busy("06:30", "07:00"), busy("21:45", "22:15")], HOURS)).toEqual({ from: 360, to: 1380 });
});

const fill = (tasks: WorkspaceItem[], rest: Partial<Parameters<typeof fillDay>[0]> = {}) => {
  const { placed, noRoom } = fillDay({ tasks, day: TODAY, today: TODAY, now: at("08:00"), busy: [], hours: HOURS, ...rest });
  return { placed: placed.map((p) => [p.item.id, p.start]), noRoom: noRoom.map((i) => i.id) };
};

it("fills the open gaps, with a break around each task", () => {
  const tasks = [task("a", { minutes: 60 }), task("b", { minutes: 60, date: "2030-01-10" }), task("c", { date: "2030-01-11" })];
  // No hour is free before 10:00 once the first one is in, so the second goes after the class
  expect(fill(tasks, { busy: [busy("10:00", "11:00")] })).toEqual({
    placed: [["a", at("08:00")], ["c", at("09:10")], ["b", at("11:10")]],
    noRoom: [],
  });
});

it("starts from now on today, on a round time", () => {
  expect(fill([task("a")], { now: at("14:02") }).placed).toEqual([["a", at("14:05")]]);
  expect(fill([task("a", { date: "2030-01-12" })], { now: at("14:02"), day: "2030-01-10" }).placed).toEqual([["a", at("08:00")]]);
});

it("finishes schoolwork before it's due, and says what doesn't fit", () => {
  const quiz = task("canvas-quiz", { time: "12:00", dueAt: 1, minutes: 60 });
  expect(fill([quiz], { busy: [busy("08:00", "11:30")] })).toEqual({ placed: [], noRoom: ["canvas-quiz"] });
  // Already late, so any time today is better than none
  expect(fill([quiz], { now: at("13:00") }).placed).toEqual([["canvas-quiz", at("13:00")]]);
  expect(fill([task("long", { minutes: 240 }), task("short")], { now: at("20:00") })).toEqual({
    placed: [["short", at("20:00")]],
    noRoom: ["long"],
  });
});

it("doesn't plan a task for a day after it's due", () => {
  expect(fill([task("due today")], { day: "2030-01-10" }).placed).toEqual([]);
  expect(fill([task("overdue", { date: "2030-01-02" })], { day: "2030-01-10" }).placed).toHaveLength(1);
});

it("moves the rest of the day around classes and shifts", () => {
  const tasks = [
    task("earlier", { time: "09:00" }),
    task("busy with", { time: "11:30", minutes: 60 }),
    task("missed the start", { time: "11:55" }),
    task("a", { time: "13:00" }),
    task("b", { time: "13:30" }),
    task("done", { time: "15:00", status: "Done" }),
    task("canvas-1", { time: "23:59", dueAt: 5, plannedAt: "2030-01-09T16:00" }),
  ];
  const { moved, stuck } = runLate({ tasks, day: TODAY, now: at("12:00"), by: 15, fixed: [busy("13:45", "15:00")] });
  expect(moved.map((m) => [m.item.id, m.start])).toEqual([
    ["missed the start", at("12:30")],
    ["a", at("13:15")],
    ["b", at("15:00")],
    ["canvas-1", at("16:15")],
  ]);
  expect(stuck).toEqual([]);
});

it("leaves a task where it is when the day has no room for it", () => {
  const { moved, stuck } = runLate({ tasks: [task("late one", { time: "23:20" })], day: TODAY, now: at("22:00"), by: 30, fixed: [] });
  expect(moved).toEqual([]);
  expect(stuck.map((i) => i.id)).toEqual(["late one"]);
});

it("finds the class of a task by its name, or says it can't tell", () => {
  const classes = [course("bio", "BSC 2010 General Biology"), course("lab", "Biology Lab"), course("his", "US History")];
  const find = (rest: Partial<WorkspaceItem>) => classFor(task("x", rest), classes)?.id;
  expect(find({ metric: "BSC2010-0003: General Biology I (Spring 2030)" })).toBe("bio");
  expect(find({ metric: "2030 Spring US HISTORY" })).toBe("his");
  expect(find({ title: "Read history chapter 4" })).toBe("his");
  expect(find({ title: "Biology homework" })).toBeUndefined();
  expect(find({ metric: "Statistics" })).toBeUndefined();
  expect(find({ title: "Read history chapter 4", tag: "Personal" })).toBeUndefined();
  expect(find({ classId: "lab", metric: "US History" })).toBe("lab");
  expect(find({ classId: "deleted", metric: "US History" })).toBe("his");
});

it("knows a workout when it sees one", () => {
  expect(["Gym", "gym at 6", "Workout with Sam", "Leg day"].map((title) => isGym(task("g", { title })))).toEqual([true, true, true, true]);
  expect(["Gymnastics essay", "Work on slides"].map((title) => isGym(task("g", { title })))).toEqual([false, false]);
});

it("lists what is due on a day and not planned for it", () => {
  const essay = task("canvas-1", { time: "23:59", dueAt: 5 });
  expect(dueOn([essay, task("own", { time: "10:00" }), task("no time")], TODAY).map((i) => i.id)).toEqual(["canvas-1", "no time"]);
  expect(dueOn([{ ...essay, status: "Done" }], TODAY)).toEqual([]);
});

it("counts a task as today's when it's planned for today", () => {
  const agenda = getAgenda(
    [
      task("due friday", { date: "2030-01-11", plannedAt: "2030-01-09T16:00" }),
      task("moved on", { date: "2030-01-07", plannedAt: "2030-01-10T16:00" }),
      task("canvas-late", { date: "2030-01-07", dueAt: 5, plannedAt: "2030-01-10T16:00" }),
      task("first", { time: "08:00" }),
    ],
    TODAY,
  );
  expect(agenda.today.map((i) => i.id)).toEqual(["first", "due friday"]);
  expect(agenda.tomorrow.map((i) => i.id)).toContain("moved on");
  expect(agenda.overdue.map((i) => i.id)).toEqual(["canvas-late"]);
});

it("says when you planned it, and when it's due", () => {
  const essay = task("canvas-1", { date: "2030-01-11", time: "23:59", plannedAt: "2030-01-09T16:00" });
  expect(taskWhen(essay, TODAY)).toBe(`${formatClock("16:00")}, due Friday`);
  expect(taskWhen(task("gym", { time: "18:00", repeat: "daily", plannedAt: "2030-01-09T19:00" }), TODAY)).toBe(formatClock("19:00"));
  expect(taskWhen(task("call", { time: "18:00" }), TODAY)).toBe(formatClock("18:00"));
  // Planned for another day, but due today
  expect(taskWhen({ ...essay, date: TODAY, plannedAt: "2030-01-08T16:00" }, TODAY)).toBe(formatClock("23:59"));
});

it("writes a length the way you'd say it", () => {
  expect([15, 60, 90].map(formatLength)).toEqual(["15 min", "1 h", "1 h 30 min"]);
});

it("notices when a plan is later than the due date", () => {
  const essay = task("canvas-1", { date: "2030-01-10", time: "12:00" });
  expect([afterDue(essay, TODAY, at("23:00")), afterDue(essay, "2030-01-10", at("11:30")), afterDue(essay, "2030-01-10", at("12:15"))]).toEqual([false, false, true]);
  expect(afterDue(task("canvas-2", { date: TODAY }), TODAY, at("23:00"))).toBe(false);
  expect(afterDue(task("own", { time: "09:00" }), "2030-01-12", 0)).toBe(false);
});

it("only offers the waiting list when the task would really go there", () => {
  expect(waitPatch(task("read", { plannedAt: "2030-01-08T10:00" }), TODAY)).toEqual({ plannedAt: undefined });
  expect(waitPatch(task("call", { date: "2030-01-08", time: "10:00" }), TODAY)).toEqual({ time: undefined });
  expect(waitPatch(task("gym", { date: "2030-01-08", time: "10:00", repeat: "daily", plannedAt: "2030-01-08T11:00" }), TODAY)).toBeNull();
});

it("can put a changed task back exactly as it was", () => {
  const before = [task("gym", { time: "18:00", remindBefore: 10 }), task("canvas-1", { date: "2030-01-11", time: "23:59", dueAt: Date.parse("2030-01-11T23:59:00"), minutes: 45 })];
  for (const item of before) {
    const patch = { ...planPatch(item, "2030-01-10", at("09:00")), minutes: 90 };
    const changed = patchTask(before, item.id, patch, TODAY, 1).items;
    const back = patchTask(changed, item.id, changeBack(item, patch), TODAY, 0).items;
    expect(JSON.parse(JSON.stringify(back))).toEqual(before);
  }
});

it("ticks what is due within a week, or everything when nothing is", () => {
  const [soon, late, far] = [task("soon", { date: "2030-01-16" }), task("late", { date: "2030-01-01" }), task("far", { date: "2030-02-01" })];
  expect(soonOnes([soon, late, far], TODAY).map((i) => i.id)).toEqual(["soon", "late"]);
  expect(soonOnes([far], TODAY).map((i) => i.id)).toEqual(["far"]);
});

it("writes a day in the middle of a sentence", () => {
  expect(["2030-01-08", TODAY, "2030-01-10", "2030-01-11"].map((d) => dayInText(d, TODAY))).toEqual(["yesterday", "today", "tomorrow", "Friday"]);
});

it("says in a reminder when it's planned or due", () => {
  expect(reminderText(task("read", { date: "2030-01-12", plannedAt: "2030-01-09T19:00" }), TODAY)).toBe(`Planned for today, ${formatClock("19:00")}`);
  expect(reminderText(task("canvas-1", { date: "2030-01-10", time: "12:00", plannedAt: "2030-01-09T19:00" }), TODAY)).toBe(`Due tomorrow, ${formatClock("12:00")}`);
});
