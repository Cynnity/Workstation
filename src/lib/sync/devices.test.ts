import "fake-indexeddb/auto";
import Dexie from "dexie";
import { describe, expect, it } from "vitest";
import { DEFAULT_FOCUS_MODES } from "@/config/focusModes";
import {
  addActivity,
  createActivity,
  createLayouts,
  totalActivity,
  type ActivityState,
  type LayoutsState,
} from "../workspaceFiles";
import { mergeFile, serializeJson } from "./merge";

const sync = <T>(path: string, base: T | null, a: T, b: T) =>
  JSON.parse(
    mergeFile(path, base && serializeJson(base), serializeJson(a), serializeJson(b)),
  ) as T;

describe("two devices", () => {
  it("adds up activity from the same day", () => {
    const base = addActivity(createActivity(), "phone", "2026-12-25", 1);
    const phone = addActivity(base, "phone", "2026-12-26", 2);
    const laptop = addActivity(base, "laptop", "2026-12-26", 3);
    const merged = sync<ActivityState>("data/activity.json", base, phone, laptop);
    expect(totalActivity(merged)).toEqual({ "2026-12-25": 1, "2026-12-26": 5 });
  });

  it("combines layout changes made on both", () => {
    const base = createLayouts();
    const edit = (change: (l: LayoutsState["modes"][0]["layout"]) => unknown, at: number) => {
      const copy = structuredClone(base);
      change(copy.modes[0].layout);
      return { ...copy, updatedAt: at };
    };
    const phone = edit((l) => l.splice(0, 1), 1);
    const laptop = edit((l) => l.push({ id: "new", type: "weather", size: "1x1" }), 2);
    const ids = sync<LayoutsState>("data/layouts.json", base, phone, laptop)
      .modes[0].layout.map((w) => w.id);
    expect(ids).toContain("new");
    expect(ids).not.toContain(DEFAULT_FOCUS_MODES[0].layout[0].id);
  });
});

it("moves layouts and activity from an older version into synced files", async () => {
  const old = new Dexie("my-workstation-db");
  old.version(3).stores({
    settings: "key, updatedAt",
    focusModes: "id, label",
    pages: "id, tab, updatedAt",
    records: "id, collection, updatedAt",
    activityLog: "date, count, updatedAt",
    syncBases: "path",
  });
  const modes = structuredClone(DEFAULT_FOCUS_MODES);
  modes[0].layout = modes[0].layout.filter((w) =>
    ["budget-snapshot", "focus-timer"].includes(w.type),
  );
  await old.table("focusModes").bulkPut(modes);
  await old.table("settings").put({ key: "ui.layoutSeedVersion", value: 5, updatedAt: 1 });
  await old.table("activityLog").put({ date: "2026-12-24", count: 7, updatedAt: 1 });
  old.close();

  const { storage } = await import("../storage");
  const layouts = await storage.readJson<LayoutsState>("layouts.json");
  const activity = await storage.readJson<ActivityState>("activity.json");
  expect(layouts?.modes.map((m) => m.id)).toEqual(["default", "school", "chill"]);
  // The two that were left, plus the ones new in this version
  expect(layouts?.modes[0].layout.map((w) => w.type)).toEqual([
    "upcoming", "links", "budget-snapshot", "focus-timer", "habits", "countdowns", "cards", "games", "flashcards", "rpg",
  ]);
  expect(totalActivity(activity!)).toEqual({ "2026-12-24": 7 });
});
