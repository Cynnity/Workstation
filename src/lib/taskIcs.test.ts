import { describe, expect, it } from "vitest";
import { parseCalendar } from "./canvasImport";
import { placeOf } from "./tripPlace";
import { buildTasksIcs, tripDatesAt, upcomingSchoolwork, upcomingTripTasks } from "./taskIcs";
import type { WorkspaceItem } from "@/types/records";
import type { TripDay } from "@/types/trip";

const task = (id: string, extra: Partial<WorkspaceItem> = {}): WorkspaceItem => ({
  id, collection: "planner", title: id, date: "2027-04-10", status: "To Do", tag: "Travel",
  metric: "", excerpt: "", pageId: id, updatedAt: 0, ...extra,
});
const day = (date: string, lat: number, lng: number): TripDay => ({
  id: date, dayNumber: 1, date, city: "", color: "",
  stops: [{ id: date, time: "", title: "", category: "Food", costJpy: 0, lat, lng, visited: false }],
});

describe("trip to-dos in the calendar", () => {
  it("lists open trip to-dos from today on", () => {
    const list = [
      task("later", { date: "2027-04-12" }),
      task("timed", { time: "09:00" }),
      task("untimed"),
      task("past", { date: "2027-04-09" }),
      task("done", { status: "Done" }),
      task("school", { tag: "School" }),
    ];
    expect(upcomingTripTasks(list, "2027-04-10").map((t) => t.id)).toEqual(["untimed", "timed", "later"]);
  });

  it("uses Japan time only for days that begin there", () => {
    const japan = tripDatesAt([day("2027-04-09", 40.7, -74), day("2027-04-10", 35.7, 139.7), day("2027-04-12", 35.7, 139.7)], placeOf({}));
    expect(japan).toEqual({ from: "2027-04-10", to: "2027-04-12", timeZone: "Asia/Tokyo" });
    const ics = buildTasksIcs(
      [task("home", { date: "2027-04-09", time: "20:00" }), task("there", { date: "2027-04-11", time: "18:00" })],
      {},
      japan,
    );
    const home = new Date("2027-04-09T20:00:00").toISOString().replace(/[-:]|\.000/g, "");
    expect(ics).toContain(`DTSTART:${home}`);
    expect(ics).toContain("DTSTART:20270411T090000Z");
    expect(tripDatesAt([], placeOf({}))).toBeNull();
  });

  it("alerts at 9 AM, or before the time", () => {
    const ics = buildTasksIcs(
      [task("a"), task("b", { time: "10:00" }), task("c", { time: "10:00", remindBefore: 0 }), task("bad", { date: "" })],
      {},
      null,
    );
    expect(ics.match(/TRIGGER:.*/g)?.map((t) => t.trim())).toEqual(["TRIGGER:PT9H", "TRIGGER:-PT15M", "TRIGGER:-PT0M"]);
    expect(ics).toContain("DTSTART;VALUE=DATE:20270410\r\nDTEND;VALUE=DATE:20270411");
  });

  it("can be read back with its full note", () => {
    const note = "Line one, with a comma; and more\nhttps://example.com/a?b=1 " + "é".repeat(80);
    const [item] = parseCalendar(buildTasksIcs([task("x", { title: "Pack, then go" })], { x: note }, null));
    expect(item).toMatchObject({ title: "Pack, then go", date: "2027-04-10" });
    expect(item.details).toBe(note.replace("\n", " "));
  });
});

describe("school alerts", () => {
  const alarms = (extra: Partial<WorkspaceItem>) =>
    buildTasksIcs([task("s", { tag: "School", ...extra })], {}, null).match(/TRIGGER:.*/g)?.map((t) => t.trim().slice(8));

  it("come early enough to still do the work", () => {
    expect(alarms({ time: "23:59" })).toEqual(["-PT30H", "-PT5H"]);
    expect(alarms({ time: "13:59" })).toEqual(["-PT24H", "-PT3H"]);
    expect(alarms({ time: "08:00" })).toEqual(["-PT24H", "-PT12H"]);
    expect(alarms({})).toEqual(["-PT15H", "PT9H"]);
    expect(alarms({ time: "23:59", remindBefore: 60 })).toEqual(["-PT60M"]);
  });

  it("use the exact moment and leave out what's done or past", () => {
    const dueAt = Date.UTC(2027, 3, 11, 3, 59);
    const list = [
      task("canvas-1", { dueAt, time: "23:59", metric: "BIO 1" }),
      task("typed", { tag: "School", date: "2027-04-11" }),
      task("done", { tag: "School", status: "Done" }),
      task("old", { tag: "School", date: "2027-04-01" }),
      task("trip"),
    ];
    const open = upcomingSchoolwork(list, "2027-04-10");
    expect(open.map((t) => t.id)).toEqual(["canvas-1", "typed"]);
    expect(buildTasksIcs(open, {}, null)).toContain("SUMMARY:canvas-1 (BIO 1)");
    expect(buildTasksIcs(open, {}, null)).toContain("DTSTART:20270411T035900Z\r\nDTEND:20270411T035900Z");
  });
});
