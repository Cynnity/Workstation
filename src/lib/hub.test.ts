import { describe, expect, it } from "vitest";
import {
  classesOn,
  classStatus,
  groupLinks,
  moveLink,
  neededOnFinal,
  normalizeUrl,
  sortWishes,
} from "./hub";
import { mergeDueItems, parseCalendar } from "./canvasImport";
import { localWhen } from "./dueTime";
import { cloneFocusModes } from "../config/focusModes";
import { LAYOUT_SEED_VERSION, upgradeModes } from "./workspaceFiles";
import type { HubClass } from "../types/hub";

describe("links", () => {
  it("completes addresses and refuses anything that isn't a website", () => {
    expect(normalizeUrl(" school.instructure.com ")).toBe("https://school.instructure.com/");
    expect(normalizeUrl("http://a.edu/x?y=1")).toBe("http://a.edu/x?y=1");
    for (const bad of ["", "hello", "two words.com", "javascript:alert(1)", "javascript://a.b/%0aalert(1)", "file:///c.d"]) {
      expect(normalizeUrl(bad)).toBeNull();
    }
  });

  it("moves a link past other groups", () => {
    const link = (id: string, group: string) => ({ id, group, title: id, url: "https://a.b/" });
    const links = [link("1", "A"), link("2", "B"), link("3", "A")];
    expect(moveLink(links, "3", -1).map((l) => l.id)).toEqual(["3", "2", "1"]);
    expect(moveLink(links, "1", -1)).toBe(links);
    expect(groupLinks(links).map((g) => [g.group, g.links.length])).toEqual([["A", 2], ["B", 1]]);
  });
});

describe("college", () => {
  const item = (id: string, start: string, end: string): HubClass => ({ id, name: id, days: [1], start, end });
  it("knows what's on", () => {
    const list = [item("b", "13:00", "14:00"), item("a", "09:30", "10:45")];
    expect(classesOn(list, 1).map((c) => c.id)).toEqual(["a", "b"]);
    expect(classesOn(list, 2)).toEqual([]);
    const at = (h: number, m: number) => new Date(2027, 0, 4, h, m);
    expect(classStatus(list[1], at(9, 0))).toEqual({ phase: "later", minutes: 30 });
    expect(classStatus(list[1], at(9, 30))).toEqual({ phase: "now" });
    expect(classStatus(list[1], at(10, 45))).toEqual({ phase: "over" });
  });
  it("works out the final", () => {
    expect(neededOnFinal(85, 20, 90)).toBeCloseTo(110);
    expect(neededOnFinal(92, 30, 90)).toBeCloseTo(85.33, 1);
    expect(neededOnFinal(92, 0, 90)).toBeNull();
  });
});

describe("Canvas calendar", () => {
  const file = [
    "BEGIN:VCALENDAR",
    "BEGIN:VEVENT",
    "UID:event-assignment-42",
    "DTSTART;VALUE=DATE;VALUE=DATE:20270115",
    "SUMMARY:Essay 1\\, draft and a very long ti",
    " tle [ENG 101]",
    "DESCRIPTION:Two pages\\nMLA",
    "BEGIN:VALARM",
    "DESCRIPTION:Reminder",
    "END:VALARM",
    "END:VEVENT",
    "BEGIN:VEVENT",
    "UID:event-assignment-43",
    "DTSTART:20270116T045900Z",
    "SUMMARY:Quiz [BIO 2]",
    "END:VEVENT",
    "BEGIN:VEVENT",
    "UID:event-assignment-1",
    "DTSTART:20261001T120000",
    "SUMMARY:Old one",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  it("reads titles, courses and local times", () => {
    const items = parseCalendar(file);
    expect(items.map((i) => i.title)).toEqual(["Old one", "Essay 1, draft and a very long title", "Quiz"]);
    expect(items[0].time).toBe("12:00");
    expect(items[1]).toMatchObject({ id: "canvas-event-assignment-42", course: "ENG 101", details: "Two pages MLA" });
    // Canvas gives only the date of work due at 11:59 PM
    const due = Date.UTC(2027, 0, 16, 4, 59);
    expect(items[1]).toMatchObject({ dueAt: due, ...localWhen(due) });
    expect(items[2]).toMatchObject({ dueAt: due, ...localWhen(due) });
    expect(parseCalendar("<html>nope</html>")).toEqual([]);
  });

  it("adds each one once and keeps finished work finished", () => {
    const due = parseCalendar(file);
    const first = mergeDueItems([], due, "2026-12-26", 1);
    expect([first.added, first.changed]).toEqual([2, 0]);
    const done = first.tasks.map((t) => ({ ...t, status: "Done", tag: "Work" }));
    const moved = due.map((d) => (d.title === "Quiz" ? { ...d, dueAt: d.dueAt! + 86_400_000 } : d));
    const second = mergeDueItems(done, moved, "2026-12-26", 2);
    expect([second.added, second.changed]).toEqual([0, 1]);
    expect(second.tasks.every((t) => t.status === "Done" && t.tag === "Work")).toBe(true);
    expect(mergeDueItems(second.tasks, moved, "2026-12-26").changed).toBe(0);
  });
});

describe("wishes and layouts", () => {
  it("puts the most wanted first and bought ones apart", () => {
    const { open, got } = sortWishes([
      { id: "1", title: "a", want: 1 },
      { id: "2", title: "b", want: 3 },
      { id: "3", title: "c", want: 3, gotOn: "2026-12-01" },
    ]);
    expect(open.map((w) => w.id)).toEqual(["2", "1"]);
    expect(got.map((w) => w.id)).toEqual(["3"]);
  });

  it("adds the hub to saved layouts without bringing back removed widgets", () => {
    const old = cloneFocusModes().map((m) => ({
      ...m,
      visibleTabs: m.visibleTabs.filter((t) => t !== "hub"),
      layout: m.layout.filter((w) => w.type !== "links" && w.type !== "habits"),
    }));
    const next = upgradeModes(old, 6);
    for (const mode of next) {
      expect(mode.visibleTabs.slice(0, 3)).toEqual(["homescreen", "today", "hub"]);
      expect(mode.layout.some((w) => w.type === "habits")).toBe(false);
    }
    expect(next[0].layout[0].type).toBe("links");
    expect(upgradeModes(next, LAYOUT_SEED_VERSION)).toBe(next);
  });

  it("adds Flashcards once, without bringing back what was removed", () => {
    const old = cloneFocusModes().map((m) => ({
      ...m,
      visibleTabs: m.visibleTabs.filter((t) => t !== "flashcards"),
      layout: m.layout.filter((w) => w.type !== "flashcards" && w.type !== "games"),
    }));
    const next = upgradeModes(old, 8);
    for (const mode of next) expect(mode.layout.some((w) => w.type === "games")).toBe(false);
    const has = (id: string) => next.find((m) => m.id === id)!;
    for (const id of ["default", "school"]) {
      expect(has(id).visibleTabs).toContain("flashcards");
      expect(has(id).layout.filter((w) => w.type === "flashcards")).toHaveLength(1);
    }
    expect(has("chill").visibleTabs).not.toContain("flashcards");
    expect(upgradeModes(cloneFocusModes(), 6)).toEqual(cloneFocusModes());
  });

  it("adds the Shelf once, without bringing back what was removed", () => {
    const old = cloneFocusModes().map((m) => ({ ...m, visibleTabs: m.visibleTabs.filter((t) => t !== "shelf" && t !== "flashcards") }));
    const next = upgradeModes(old, 9);
    const tabs = (id: string) => next.find((m) => m.id === id)!.visibleTabs;
    expect(tabs("default").filter((t) => t === "shelf")).toHaveLength(1);
    expect(tabs("chill")).toContain("shelf");
    expect(tabs("school")).not.toContain("shelf");
    for (const mode of next) expect(mode.visibleTabs).not.toContain("flashcards");
  });

  it("adds Notebooks for school, without bringing back Life RPG", () => {
    const old = cloneFocusModes().map((m) => ({
      ...m,
      visibleTabs: m.visibleTabs.filter((t) => t !== "rpg" && t !== "notebooks"),
      layout: m.layout.filter((w) => w.type !== "rpg"),
    }));
    for (const mode of upgradeModes(old, 11)) {
      expect(mode.visibleTabs.filter((t) => t === "notebooks")).toHaveLength(mode.id === "chill" ? 0 : 1);
      expect(mode.visibleTabs).not.toContain("rpg");
      expect(mode.layout.some((w) => w.type === "rpg")).toBe(false);
    }
  });

  it("adds Life RPG once, without bringing back what was removed", () => {
    const old = cloneFocusModes().map((m) => ({
      ...m,
      visibleTabs: m.visibleTabs.filter((t) => t !== "rpg" && t !== "shelf"),
      layout: m.layout.filter((w) => w.type !== "rpg" && w.type !== "flashcards"),
    }));
    for (const mode of upgradeModes(old, 10)) {
      expect(mode.visibleTabs.filter((t) => t === "rpg")).toHaveLength(1);
      expect(mode.visibleTabs).not.toContain("shelf");
      expect(mode.layout.some((w) => w.type === "flashcards")).toBe(false);
      expect(mode.layout.filter((w) => w.id === `${mode.id}-rpg`)).toHaveLength(mode.id === "chill" ? 0 : 1);
    }
  });
});
