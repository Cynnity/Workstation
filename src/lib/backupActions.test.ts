import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { localCopy, restoreBackup } from "./backupActions";
import type { BackupStore } from "./backups";
import { db } from "./db";
import { exportFullBackupJson } from "./dropbox";
import { storage } from "./storage";

const sync = vi.hoisted(() => ({ phase: "idle", remote: null as unknown }));
vi.mock("./sync", () => ({ syncNow: async () => ({ phase: sync.phase }) }));
vi.mock("./sync/remote", () => ({ findRemote: async () => sync.remote }));

const saved = new Map<string, string>();
let full = false;
const backups: BackupStore = {
  list: async () => [...saved.keys()].map((name) => ({ name, rev: "r" })),
  read: async ({ name }) => saved.get(name)!,
  write: async (name, contents) => {
    if (full) throw new Error("Your Dropbox is full.");
    saved.set(name, contents);
    return "r";
  },
  remove: async () => undefined,
};

const planner = (id: string) => ({ version: 1, items: [{ id }] });
let older = "";

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
  saved.clear();
  full = false;
  Object.assign(sync, { phase: "idle", remote: { id: "x", backups } });
  await storage.writeJson("planner.json", planner("old"));
  older = await exportFullBackupJson();
  await storage.writeJson("planner.json", planner("now"));
});

describe("restoreBackup", () => {
  it("keeps the current data in Dropbox before replacing it", async () => {
    await restoreBackup(older, { settings: false });
    expect(await storage.readJson("planner.json")).toEqual(planner("old"));
    expect([...saved.keys()]).toEqual([expect.stringMatching(/-before-restore\.json$/)]);
    expect([...saved.values()][0]).toContain('"now"');
  });

  it("keeps it on this device when Dropbox has no room", async () => {
    full = true;
    await restoreBackup(older, { settings: false });
    expect((await localCopy())?.contents).toContain('"now"');
  });

  it("changes nothing when the devices can't be synced first", async () => {
    for (const phase of ["offline", "error"]) {
      sync.phase = phase;
      await expect(restoreBackup(older, { settings: false })).rejects.toThrow(/Nothing was changed/);
    }
    expect(await storage.readJson("planner.json")).toEqual(planner("now"));
  });

  it("changes nothing when the backup is damaged", async () => {
    await expect(restoreBackup(older.slice(0, 80), { settings: false })).rejects.toThrow(/damaged/);
    expect(await storage.readJson("planner.json")).toEqual(planner("now"));
  });

  it("works without Dropbox", async () => {
    Object.assign(sync, { phase: "off", remote: null });
    await restoreBackup(older, { settings: true });
    expect(await storage.readJson("planner.json")).toEqual(planner("old"));
    expect((await localCopy())?.contents).toContain('"now"');
  });
});
