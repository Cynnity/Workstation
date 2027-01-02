import { tripIdOf } from "@/lib/trips";
import type { PageRecord, SettingRecord, StructuredRecord } from "./db";
import { ChangedElsewhereError } from "./sync/engine";
import { dateAndTime, shortDate } from "./when";

export interface BackupEntry {
  name: string;
  /** Opaque version, see RemoteEntry */
  rev: string;
}

/** The `backups` folder next to `data` and `pages`, which a sync never looks at. */
export interface BackupStore {
  list(): Promise<BackupEntry[]>;
  read(entry: BackupEntry): Promise<string>;
  /** Writes only if the file is still at `expectedRev` (null: doesn't exist). */
  write(name: string, contents: string, expectedRev: string | null): Promise<string>;
  remove(entry: BackupEntry): Promise<void>;
}

export interface Backup {
  exportedAt: string;
  settings: SettingRecord[];
  pages: PageRecord[];
  records: StructuredRecord[];
}

const KEEP_WEEKLY = 8;
const KEEP_EXTRA = 4;
const MONTH_MS = 30 * 86_400_000;

const WEEKLY = /^workstation-(\d{4})-W(\d{2})\.json$/;
const EXTRA = /^workstation-(\d{4}-\d{2}-\d{2})-(\d{2})(\d{2})(\d{2})(-before-restore)?\.json$/;

const two = (n: number) => String(n).padStart(2, "0");

/** One name per ISO week, so two devices can't each make a backup. */
export function weeklyName(now: Date): string {
  // The week belongs to the year its Thursday is in
  const day = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  day.setUTCDate(day.getUTCDate() + 4 - (day.getUTCDay() || 7));
  const year = day.getUTCFullYear();
  const week = Math.ceil(((day.getTime() - Date.UTC(year, 0, 1)) / 86_400_000 + 1) / 7);
  return `workstation-${year}-W${two(week)}.json`;
}

function extraName(now: Date, beforeRestore: boolean): string {
  const date = [now.getFullYear(), two(now.getMonth() + 1), two(now.getDate())].join("-");
  const time = [now.getHours(), now.getMinutes(), now.getSeconds()].map(two).join("");
  return `workstation-${date}-${time}${beforeRestore ? "-before-restore" : ""}.json`;
}

export const isBackupName = (name: string) => WEEKLY.test(name) || EXTRA.test(name);

/** When a backup is from, as far as its name tells, and what to call it. */
export function describeName(name: string): { label: string; at: number } {
  const weekly = WEEKLY.exec(name);
  if (weekly) {
    const [year, week] = [Number(weekly[1]), Number(weekly[2])];
    // January 4 is always in week 1
    const fourth = new Date(year, 0, 4);
    const monday = new Date(year, 0, 4 - ((fourth.getDay() + 6) % 7) + (week - 1) * 7);
    return { label: `Week of ${shortDate(monday.getTime())}`, at: monday.getTime() };
  }
  const extra = EXTRA.exec(name);
  if (!extra) return { label: name, at: 0 };
  const at = new Date(`${extra[1]}T${extra[2]}:${extra[3]}:${extra[4]}`).getTime();
  return { label: `${extra[5] ? "Before a restore" : "Saved by you"}, ${dateAndTime(at)}`, at };
}

/** Reads a backup file, or says in plain words what is wrong with it. */
export function parseBackup(raw: string): Backup {
  let data: Partial<Backup> & { schema?: string };
  try {
    data = JSON.parse(raw) as typeof data;
  } catch {
    throw new Error("This backup is damaged and can’t be read.");
  }
  if (data?.schema !== "my-workstation-backup") {
    throw new Error("This isn’t a Workstation backup.");
  }
  const { records, pages, settings } = data;
  if (!Array.isArray(records) || records.length === 0) throw new Error("This backup is empty.");
  return {
    exportedAt: data.exportedAt ?? "",
    settings: Array.isArray(settings) ? settings : [],
    pages: Array.isArray(pages) ? pages : [],
    records,
  };
}

const payloads = (backup: Backup) =>
  new Map(backup.records.map((r) => [r.id.replace(/^json:/, ""), r.payload as Record<string, unknown>]));

const listLength = (payload: Record<string, unknown> | undefined, key: string) =>
  Array.isArray(payload?.[key]) ? payload[key].length : 0;

/** The first trip has a file name from before there were others */
const isTrip = (file: string) => file === "japan-trip.json" || tripIdOf(file) !== null;

/** "212 tasks, 31 notes": enough to recognise the right one. */
export function summarize(backup: Backup): string {
  const files = payloads(backup);
  const trips = [...files].filter(([file]) => isTrip(file));
  const counts: [number, string][] = [
    [listLength(files.get("planner.json"), "items"), "task"],
    [listLength(files.get("budget.json"), "expenses"), "expense"],
    [listLength(files.get("workouts-pro.json"), "history"), "workout"],
    [trips.reduce((sum, [, trip]) => sum + listLength(trip, "days"), 0), "trip day"],
    [listLength(files.get("cards.json"), "cards"), "card"],
    [backup.pages.filter((p) => p.markdown?.trim()).length, "note"],
  ];
  const parts = counts.filter(([n]) => n > 0).map(([n, what]) => `${n.toLocaleString()} ${what}${n === 1 ? "" : "s"}`);
  return parts.join(", ") || "Settings only";
}

const SECTIONS: Record<string, string> = {
  "planner.json": "Planner",
  "journal.json": "Journal",
  "budget.json": "Budget",
  "workouts-pro.json": "Workouts",
  "japan-trip.json": "Japan Trip",
  "trips.json": "List of trips",
  "shopping.json": "Shopping list",
  "shifts.json": "Shifts",
  "cards.json": "Cards",
  "shelf.json": "Shelf",
  "hub.json": "My Hub",
  "flashcards.json": "Flashcards",
  "flashcard-progress.json": "Flashcard progress",
  "anime.json": "Anime",
  "games.json": "Games",
  "habits.json": "Habits",
  "countdowns.json": "Countdowns",
  "moods.json": "Moods",
  "notebooks.json": "Notebooks",
  "practice.json": "Focus time and studying",
  "rpg.json": "Life RPG",
};
/** Below this, deleting a few things looks the same as losing them */
const WORTH_WATCHING = 1000;

/** Sections that lost more than half of what they held. Pictures don't count. */
export function shrunkSections(before: Backup, after: Backup): string[] {
  const size = (value: unknown) => (value === undefined ? 0 : JSON.stringify(value).length);
  const lost = (from: number, to: number) => from > WORTH_WATCHING && to < from / 2;
  const [old, now] = [payloads(before), payloads(after)];
  const trips = [...old].filter(([file]) => tripIdOf(file) !== null).map(([file, trip]) => [file, String(trip.tripName || "Trip")]);
  const found = [...Object.entries(SECTIONS), ...trips]
    .filter(([file]) => lost(size(old.get(file)), size(now.get(file))))
    .map(([, label]) => label);
  const notes = (b: Backup) => b.pages.reduce((sum, p) => sum + (p.markdown?.length ?? 0), 0);
  return lost(notes(before), notes(after)) ? [...found, "Notes"] : found;
}

const beyondNewest = (names: string[], pattern: RegExp, keep: number) =>
  names.filter((n) => pattern.test(n)).sort().reverse().slice(keep);

export const weeklyToRemove = (names: string[]) => beyondNewest(names, WEEKLY, KEEP_WEEKLY);
export const extrasToRemove = (names: string[]) => beyondNewest(names, EXTRA, KEEP_EXTRA);

/** Leaving an old backup behind does no harm, so a failure here is ignored. */
async function removeAll(store: BackupStore, entries: BackupEntry[], names: string[]): Promise<void> {
  for (const entry of entries.filter((e) => names.includes(e.name))) {
    await store.remove(entry).catch(() => undefined);
  }
}

/** Writes a backup and reads it back; a damaged one is thrown away again. */
async function writeChecked(store: BackupStore, name: string, contents: string, expectedRev: string | null) {
  const entry = { name, rev: await store.write(name, contents, expectedRev) };
  if ((await store.read(entry)) !== contents) {
    await store.remove(entry).catch(() => undefined);
    throw new Error("The backup didn’t arrive in one piece. The app will try again.");
  }
}

export interface WeeklyResult {
  /** False when this or another device already saved this week's */
  made: boolean;
  exportedAt: string;
  /** Sections that are much smaller than in the backup before */
  shrunk: string[];
}

export async function saveWeeklyBackup(
  store: BackupStore,
  create: () => Promise<string>,
  now: Date,
): Promise<WeeklyResult> {
  const name = weeklyName(now);

  /** The one that is already there, unless it can't be read */
  const readExisting = async (entries: BackupEntry[]) => {
    const existing = entries.find((e) => e.name === name);
    if (!existing) return null;
    const raw = await store.read(existing);
    try {
      return { existing, backup: parseBackup(raw) };
    } catch {
      return { existing, backup: null };
    }
  };
  const alreadyMade = (backup: Backup): WeeklyResult => ({ made: false, exportedAt: backup.exportedAt, shrunk: [] });

  const entries = await store.list();
  const found = await readExisting(entries);
  if (found?.backup) return alreadyMade(found.backup);

  const contents = await create();
  const backup = parseBackup(contents);
  try {
    await writeChecked(store, name, contents, found?.existing.rev ?? null);
  } catch (err) {
    if (!(err instanceof ChangedElsewhereError)) throw err;
    // Another device was a moment faster
    const theirs = await readExisting(await store.list());
    if (theirs?.backup) return alreadyMade(theirs.backup);
    throw err;
  }

  const before = entries.filter((e) => WEEKLY.test(e.name) && e.name < name).sort((a, b) => b.name.localeCompare(a.name))[0];
  let shrunk: string[] = [];
  if (before) {
    try {
      shrunk = shrunkSections(parseBackup(await store.read(before)), backup);
    } catch {
      // Without anything to compare with, it isn't safe to remove older ones
      return { made: true, exportedAt: backup.exportedAt, shrunk };
    }
  }
  if (shrunk.length === 0) {
    await removeAll(store, entries, weeklyToRemove([...entries.map((e) => e.name), name]));
  }
  return { made: true, exportedAt: backup.exportedAt, shrunk };
}

/** One saved by hand, or kept just before a restore. */
export async function saveExtraBackup(
  store: BackupStore,
  contents: string,
  now: Date,
  beforeRestore: boolean,
): Promise<void> {
  const name = extraName(now, beforeRestore);
  await writeChecked(store, name, contents, null);
  const entries = await store.list().catch(() => []);
  await removeAll(store, entries, extrasToRemove(entries.map((e) => e.name)));
}

/** For people without Dropbox. `since` is when this device started counting. */
export function reminderDue(
  { since, savedAt = 0, remindedAt = 0 }: { since: number; savedAt?: number; remindedAt?: number },
  now: number,
): boolean {
  return now - Math.max(since, savedAt, remindedAt) > MONTH_MS;
}
