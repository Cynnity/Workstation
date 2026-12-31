import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db, PREF_KEYS, setSetting } from "../db";
import { exportFullBackupJson, importFullBackupJson, saveDropboxConfig } from "../dropbox";
import { localFiles, storage } from "../storage";
import type { BackupEntry, BackupStore } from "../backups";
import { backupIfDue, backupStatusStore, readBackupState, resetBackupRetry } from "./autoBackup";
import { runSync } from "./engine";
import { onFileChange, type FileChange } from "./fileEvents";
import { FakeDevice, FakeRemote } from "./testDevices";

const folder = () => {
  const files = new Map<string, string>();
  const store = {
    list: vi.fn(async () => [...files.keys()].map((name) => ({ name, rev: "r" }))),
    read: async ({ name }: BackupEntry) => files.get(name)!,
    write: vi.fn(async (name: string, contents: string) => {
      files.set(name, contents);
      return "r";
    }),
    remove: async ({ name }: BackupEntry) => void files.delete(name),
  } satisfies BackupStore;
  return { files, store };
};

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
  resetBackupRetry();
});

const DATA = "data/planner.json";
const list = (updatedAt: number, ...ids: string[]) => ({ version: 1, updatedAt, items: ids.map((id) => ({ id })) });
const ids = (json: string | undefined) => (JSON.parse(json!) as { items: { id: string }[] }).items.map((i) => i.id);

describe("the automatic backup", () => {
  it("is made once, then leaves Dropbox alone until next week", async () => {
    const { files, store } = folder();
    await storage.writeJson("planner.json", list(1, "a"));
    await backupIfDue({ id: "x", backups: store });
    expect(files.size).toBe(1);
    expect(backupStatusStore.get()).toMatchObject({ problem: null, lastAt: expect.any(Number) as number });
    await backupIfDue({ id: "x", backups: store });
    expect(store.list).toHaveBeenCalledTimes(1);
  });

  it("starts again for another Dropbox", async () => {
    const [one, two] = [folder(), folder()];
    await storage.writeJson("planner.json", list(1, "a"));
    await backupIfDue({ id: "x", backups: one.store });
    await backupIfDue({ id: "y", backups: two.store });
    expect(two.files.size).toBe(1);
  });

  it("remembers what got much smaller, for people who miss the message", async () => {
    const { files, store } = folder();
    const many = Array.from({ length: 100 }, (_, i) => `task-${i}`);
    await storage.writeJson("planner.json", list(1, ...many));
    files.set("workstation-2020-W01.json", await exportFullBackupJson());
    await storage.writeJson("planner.json", list(2, "a"));
    await backupIfDue({ id: "x", backups: store });
    expect(backupStatusStore.get().shrunk).toEqual(["Planner"]);
    expect((await readBackupState()).shrunk).toEqual(["Planner"]);
  });

  it("explains a failure and waits a while before trying again", async () => {
    const { store } = folder();
    await storage.writeJson("planner.json", list(1, "a"));
    store.write.mockRejectedValueOnce(new Error("Your Dropbox is full."));
    await backupIfDue({ id: "x", backups: store });
    expect(backupStatusStore.get().problem).toBe("Your Dropbox is full.");
    await backupIfDue({ id: "x", backups: store });
    expect(store.write).toHaveBeenCalledTimes(1);
    resetBackupRetry();
    await backupIfDue({ id: "x", backups: store });
    expect(backupStatusStore.get().problem).toBeNull();
  });
});

describe("what a backup leaves out", () => {
  it("has no sign-ins and no copy of an older backup", async () => {
    await storage.writeJson("planner.json", list(1, "a"));
    await saveDropboxConfig({ appKey: "k", accessToken: "secret-token" });
    await setSetting(PREF_KEYS.beforeRestore, { at: 1, contents: "older-copy" });
    const raw = await exportFullBackupJson();
    expect(raw).not.toContain("secret-token");
    expect(raw).not.toContain("older-copy");
  });
});

describe("restoring", () => {
  it("tells the open screens, so they can't save the old data over it", async () => {
    await storage.writeJson("planner.json", list(1, "a"));
    const raw = await exportFullBackupJson();
    await storage.writeJson("planner.json", list(2));
    const seen: FileChange[] = [];
    const stop = onFileChange((change) => seen.push(change));
    await importFullBackupJson(raw);
    stop();
    expect(seen.map((c) => c.path)).toEqual([DATA]);
    expect(ids(seen[0].next!)).toEqual(["a"]);
  });

  it("can leave this device's own settings as they are", async () => {
    await storage.writeJson("planner.json", list(1, "a"));
    await setSetting(PREF_KEYS.surface, "light");
    const raw = await exportFullBackupJson();
    await setSetting(PREF_KEYS.surface, "obsidian");
    await importFullBackupJson(raw, { settings: false });
    expect((await db.settings.get(PREF_KEYS.surface))?.value).toBe("obsidian");
  });

  it("reaches a second device, and what was wrong doesn't come back", async () => {
    const remote = new FakeRemote();
    const laptop = new FakeDevice();
    const syncAll = async () => {
      await runSync(localFiles, remote);
      await runSync(laptop, remote);
      await runSync(localFiles, remote);
    };
    await storage.writeJson("planner.json", list(1, "a", "b"));
    await storage.writeMarkdown("a", "My notes");
    await syncAll();
    const raw = await exportFullBackupJson();

    // Something goes wrong and spreads to every device
    await storage.writeJson("planner.json", list(2, "junk"));
    await storage.deleteMarkdown("a");
    await syncAll();
    expect(ids(laptop.files.get(DATA))).toEqual(["junk"]);
    expect(laptop.files.has("pages/a.md")).toBe(false);

    await importFullBackupJson(raw);
    await syncAll();
    expect(ids(laptop.files.get(DATA))).toEqual(["a", "b"]);
    expect(laptop.files.get("pages/a.md")).toBe("My notes");
    expect(ids((await localFiles.listFiles()).get(DATA))).toEqual(["a", "b"]);

    // Later edits on the second device still arrive as usual
    laptop.files.set(DATA, JSON.stringify(list(3, "a", "b", "c")));
    await syncAll();
    await runSync(laptop, remote);
    await runSync(localFiles, remote);
    expect(ids((await localFiles.listFiles()).get(DATA))).toEqual(["a", "b", "c"]);
  });
});
