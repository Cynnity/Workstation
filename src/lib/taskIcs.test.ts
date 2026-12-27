import { describe, expect, it } from "vitest";
import { parseCalendar } from "./canvasImport";
import { buildTasksIcs, japanDates, upcomingTripTasks } from "./taskIcs";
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
    const japan = japanDates([day("2027-04-09", 40.7, -74), day("2027-04-10", 35.7, 139.7), day("2027-04-12", 35.7, 139.7)]);
    expect(japan).toEqual(["2027-04-10", "2027-04-12"]);
    const ics = buildTasksIcs(
      [task("home", { date: "2027-04-09", time: "20:00" }), task("there", { date: "2027-04-11", time: "18:00" })],
      {},
      japan,
    );
    const home = new Date("2027-04-09T20:00:00").toISOString().replace(/[-:]|\.000/g, "");
    expect(ics).toContain(`DTSTART:${home}`);
    expect(ics).toContain("DTSTART:20270411T090000Z");
    expect(japanDates([])).toBeNull();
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
