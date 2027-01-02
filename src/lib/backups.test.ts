import { describe, expect, it } from "vitest";
import {
  extrasToRemove,
  isBackupName,
  parseBackup,
  reminderDue,
  saveExtraBackup,
  saveWeeklyBackup,
  shrunkSections,
  summarize,
  weeklyName,
  weeklyToRemove,
  type BackupEntry,
  type BackupStore,
} from "./backups";
import { ChangedElsewhereError } from "./sync/engine";

const backup = (files: Record<string, unknown>, notes: string[] = [], exportedAt = "2027-02-08T10:00:00.000Z") =>
  JSON.stringify({
    schema: "my-workstation-backup",
    version: 1,
    exportedAt,
    settings: [],
    pages: notes.map((markdown, i) => ({ id: `n${i}`, markdown })),
    records: Object.entries(files).map(([name, payload]) => ({ id: `json:${name}`, payload })),
  });
const tasks = (n: number) => ({ version: 1, items: Array.from({ length: n }, (_, i) => ({ id: `t${i}`, title: "Read a chapter" })) });
const full = (n = 50) => backup({ "planner.json": tasks(n) });

class FakeFolder implements BackupStore {
  files = new Map<string, { contents: string; rev: string }>();
  damageWrites = false;
  failWrites = false;
  removed: string[] = [];
  private n = 0;
  put(name: string, contents: string) {
    const rev = `r${++this.n}`;
    this.files.set(name, { contents, rev });
    return rev;
  }
  async list() {
    return [...this.files].map(([name, { rev }]) => ({ name, rev }));
  }
  async read({ name }: BackupEntry) {
    const file = this.files.get(name);
    if (!file) throw new ChangedElsewhereError();
    return file.contents;
  }
  async write(name: string, contents: string, expectedRev: string | null) {
    if (this.failWrites) throw new Error("Your Dropbox is full.");
    if ((this.files.get(name)?.rev ?? null) !== expectedRev) throw new ChangedElsewhereError();
    return this.put(name, this.damageWrites ? contents.slice(0, 40) : contents);
  }
  async remove({ name }: BackupEntry) {
    this.removed.push(name);
    this.files.delete(name);
  }
}

const FEB_8 = new Date(2027, 1, 8, 12);
const W = (week: number) => `workstation-2027-W${String(week).padStart(2, "0")}.json`;
const withWeeks = (from: number, to: number, contents = full()) => {
  const folder = new FakeFolder();
  for (let w = from; w <= to; w++) folder.put(W(w), contents);
  return folder;
};

describe("backup names", () => {
  it("use the year and week, across New Year too", () => {
    expect(weeklyName(FEB_8)).toBe("workstation-2027-W06.json");
    expect(weeklyName(new Date(2027, 1, 14, 23))).toBe("workstation-2027-W06.json");
    expect(weeklyName(new Date(2027, 0, 1))).toBe("workstation-2026-W53.json");
    expect(weeklyName(new Date(2027, 0, 4))).toBe("workstation-2027-W01.json");
  });

  it("leave other files in the folder alone", () => {
    expect(isBackupName("workstation-2027-W06.json")).toBe(true);
    expect(isBackupName("workstation-2027-02-08-143005-before-restore.json")).toBe(true);
    for (const other of ["notes.json", "workstation-2027-W06 (conflicted copy).json", "../workstation-2027-W06.json"]) {
      expect(isBackupName(other)).toBe(false);
    }
  });
});

describe("reading a backup", () => {
  it("refuses damaged and unrelated files", () => {
    expect(() => parseBackup(full().slice(0, 200))).toThrow(/damaged/);
    expect(() => parseBackup("[]")).toThrow(/isn’t a Workstation backup/);
    expect(() => parseBackup(backup({}))).toThrow(/empty/);
  });

  it("says what it holds", () => {
    const parsed = parseBackup(
      backup({ "planner.json": tasks(3), "japan-trip.json": { version: 1, days: [1, 2], expenses: [1] }, "budget.json": { expenses: [1] } }, ["Hi", "", "There"]),
    );
    expect(summarize(parsed)).toBe("3 tasks, 1 expense, 2 trip days, 2 notes");
  });
});

describe("the weekly backup", () => {
  it("is saved once a week, however many devices there are", async () => {
    const folder = new FakeFolder();
    expect((await saveWeeklyBackup(folder, async () => full(), FEB_8)).made).toBe(true);
    const second = await saveWeeklyBackup(folder, async () => full(51), FEB_8);
    expect(second.made).toBe(false);
    expect(second.exportedAt).toBe("2027-02-08T10:00:00.000Z");
    expect([...folder.files.keys()]).toEqual([W(6)]);
  });

  it("is made once when two devices save at the same moment", async () => {
    const folder = new FakeFolder();
    const other = async () => {
      folder.put(W(6), full(10));
      return full(11);
    };
    expect((await saveWeeklyBackup(folder, other, FEB_8)).made).toBe(false);
    expect(folder.files.get(W(6))!.contents).toBe(full(10));
  });

  it("keeps the last 8", async () => {
    const folder = withWeeks(1, 9);
    await saveWeeklyBackup(folder, async () => full(), new Date(2027, 2, 8, 12)); // week 10
    expect([...folder.files.keys()].sort()).toEqual([3, 4, 5, 6, 7, 8, 9, 10].map(W));
  });

  it("removes nothing when the upload fails", async () => {
    const folder = withWeeks(1, 9);
    folder.failWrites = true;
    await expect(saveWeeklyBackup(folder, async () => full(), new Date(2027, 2, 8))).rejects.toThrow(/full/);
    expect(folder.removed).toEqual([]);
  });

  it("throws away one that arrived damaged, and keeps the old ones", async () => {
    const folder = withWeeks(1, 9);
    folder.damageWrites = true;
    await expect(saveWeeklyBackup(folder, async () => full(), new Date(2027, 2, 8))).rejects.toThrow(/in one piece/);
    expect(folder.removed).toEqual([W(10)]);
    expect(folder.files.size).toBe(9);
  });

  it("replaces this week's when it can't be read", async () => {
    const folder = new FakeFolder();
    folder.put(W(6), full().slice(0, 100));
    expect((await saveWeeklyBackup(folder, async () => full(), FEB_8)).made).toBe(true);
    expect(folder.files.get(W(6))!.contents).toBe(full());
  });

  it("keeps every older one and says so when something got much smaller", async () => {
    const folder = withWeeks(1, 9);
    const result = await saveWeeklyBackup(folder, async () => full(5), new Date(2027, 2, 8));
    expect(result.shrunk).toEqual(["Planner"]);
    expect(folder.removed).toEqual([]);
    expect(folder.files.size).toBe(10);
  });

  it("keeps every older one when the one before can't be read", async () => {
    const folder = withWeeks(1, 9);
    folder.put(W(9), "damaged");
    await saveWeeklyBackup(folder, async () => full(), new Date(2027, 2, 8));
    expect(folder.removed).toEqual([]);
  });

  it("still counts as saved when removing an old one fails", async () => {
    const folder = withWeeks(1, 9);
    folder.remove = () => Promise.reject(new Error("offline"));
    expect((await saveWeeklyBackup(folder, async () => full(), new Date(2027, 2, 8))).made).toBe(true);
  });
});

describe("other trips in a backup", () => {
  const trip = (name: string, days: number) => ({ tripName: name, days: Array.from({ length: days }, (_, i) => ({ id: `day-${i}`, city: "x".repeat(90) })) });
  it("counts the days of every trip", () => {
    expect(summarize(parseBackup(backup({ "japan-trip.json": trip("Japan", 2), "trip-t-1.json": trip("Seoul", 3), "trips.json": { trips: [] } })))).toBe("5 trip days");
  });
  it("names the trip that lost its days", () => {
    const now = parseBackup(backup({ "trip-t-1.json": trip("Seoul", 1) }));
    expect(shrunkSections(parseBackup(backup({ "trip-t-1.json": trip("Seoul", 30) })), now)).toEqual(["Seoul"]);
  });
});

describe("noticing lost data", () => {
  const compare = (a: string, b: string) => shrunkSections(parseBackup(a), parseBackup(b));
  it("sees a section or the notes disappear, even next to big pictures", () => {
    const pictures = { "ticket-a.json": { image: "x".repeat(500_000) } };
    expect(compare(backup({ ...pictures, "budget.json": tasks(40) }), backup({ ...pictures, "budget.json": tasks(2) }))).toEqual(["Budget"]);
    expect(compare(backup({ ...pictures, "budget.json": tasks(40) }), backup(pictures))).toEqual(["Budget"]);
    expect(compare(backup({ a: 1 }, ["x".repeat(4000)]), backup({ a: 1 }, ["x"]))).toEqual(["Notes"]);
  });
  it("doesn't mind deleted pictures, small lists or normal changes", () => {
    expect(compare(backup({ "ticket-a.json": { image: "x".repeat(9000) } }), backup({ "ticket-a.json": { image: null } }))).toEqual([]);
    expect(compare(backup({ "habits.json": tasks(3) }), backup({ "habits.json": tasks(1) }))).toEqual([]);
    expect(compare(full(50), full(40))).toEqual([]);
  });
});

describe("extra backups", () => {
  it("never push out the weekly ones", async () => {
    const folder = withWeeks(1, 8);
    for (let minute = 0; minute < 6; minute++) {
      await saveExtraBackup(folder, full(), new Date(2027, 1, 8, 12, minute), minute === 5);
    }
    const names = [...folder.files.keys()];
    expect(names.filter((n) => n.includes("-W"))).toHaveLength(8);
    expect(names.filter((n) => !n.includes("-W")).sort()).toEqual([
      "workstation-2027-02-08-120200.json",
      "workstation-2027-02-08-120300.json",
      "workstation-2027-02-08-120400.json",
      "workstation-2027-02-08-120500-before-restore.json",
    ]);
    expect(weeklyToRemove(names)).toEqual([]);
    expect(extrasToRemove(names)).toEqual([]);
  });
});

describe("the monthly reminder", () => {
  const DAY = 86_400_000;
  it("comes a month after the last backup, and once a month", () => {
    expect(reminderDue({ since: 0 }, 29 * DAY)).toBe(false);
    expect(reminderDue({ since: 0 }, 31 * DAY)).toBe(true);
    expect(reminderDue({ since: 0, savedAt: 20 * DAY }, 31 * DAY)).toBe(false);
    expect(reminderDue({ since: 0, remindedAt: 31 * DAY }, 40 * DAY)).toBe(false);
    expect(reminderDue({ since: 0, remindedAt: 31 * DAY }, 62 * DAY)).toBe(true);
  });
});
