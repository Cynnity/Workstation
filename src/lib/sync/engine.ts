import { mergeFile } from "./merge";

export interface RemoteEntry {
  path: string;
  /** Opaque version; changes whenever the file's contents do */
  rev: string;
}

/** Where the shared copy lives: a Dropbox app folder or a folder on disk. */
export interface RemoteStore {
  list(): Promise<RemoteEntry[]>;
  read(entry: RemoteEntry): Promise<string>;
  /** Writes only if the file is still at `expectedRev` (null: doesn't exist). */
  write(path: string, contents: string, expectedRev: string | null): Promise<string>;
  remove(path: string, expectedRev: string): Promise<void>;
}

/** What this device and the shared copy last agreed on. */
export interface SyncBase {
  path: string;
  contents: string;
  /** null for starter content that has never been synced */
  rev: string | null;
}

export interface LocalStore {
  listFiles(): Promise<Map<string, string>>;
  /** Swaps the file only if it still holds `expected`; null means absent. */
  replaceFile(
    path: string,
    expected: string | null,
    next: string | null,
  ): Promise<boolean>;
  listBases(): Promise<SyncBase[]>;
  putBase(base: SyncBase): Promise<void>;
  deleteBase(path: string): Promise<void>;
}

/** Someone else changed the file between reading and writing it. */
export class ChangedElsewhereError extends Error {}

export interface SyncReport {
  uploaded: number;
  downloaded: number;
  merged: number;
  /** Files left alone, with the reason */
  skipped: { path: string; reason: string }[];
}

const MAX_ROUNDS = 4;

/** Data files hold everything in a module, so they are never removed by a sync. */
const canDelete = (path: string) => path.startsWith("pages/");

export async function runSync(
  local: LocalStore,
  remote: RemoteStore,
  /** Upgrades files written by older versions */
  normalize: (path: string, contents: string) => Promise<string> = async (
    _path,
    contents,
  ) => contents,
): Promise<SyncReport> {
  const report: SyncReport = {
    uploaded: 0,
    downloaded: 0,
    merged: 0,
    skipped: [],
  };

  for (let round = 0; round < MAX_ROUNDS; round++) {
    report.skipped = [];
    const retry = await syncOnce(local, remote, normalize, report);
    if (!retry) return report;
  }
  report.skipped.push({ path: "", reason: "files keep changing, will try again" });
  return report;
}

async function syncOnce(
  local: LocalStore,
  remote: RemoteStore,
  normalize: (path: string, contents: string) => Promise<string>,
  report: SyncReport,
): Promise<boolean> {
  const [entries, files, baseRows] = await Promise.all([
    remote.list(),
    local.listFiles(),
    local.listBases(),
  ]);
  const remoteByPath = new Map(entries.map((e) => [e.path, e]));
  // An empty shared folder was reset or swapped; it doesn't mean "delete everything"
  const trustRemoteDeletes = entries.length > 0;
  const bases = new Map(baseRows.map((b) => [b.path, b]));
  const paths = new Set([...files.keys(), ...remoteByPath.keys(), ...bases.keys()]);
  let retry = false;

  for (const path of [...paths].sort()) {
    const mine = files.get(path) ?? null;
    const theirs = remoteByPath.get(path) ?? null;
    const base = bases.get(path) ?? null;
    const synced = base !== null && base.rev !== null;
    const localChanged = mine !== (base?.contents ?? null);
    const remoteChanged = (theirs?.rev ?? null) !== (base?.rev ?? null);

    /** Applies a change here, or asks for another round if it moved meanwhile. */
    const applyLocal = async (next: string | null): Promise<boolean> => {
      if (next === mine) return true;
      const ok = await local.replaceFile(path, mine, next);
      if (!ok) retry = true;
      return ok;
    };

    try {
      if (mine === null && theirs === null) {
        await local.deleteBase(path);
      } else if (theirs === null) {
        const deletedElsewhere =
          canDelete(path) && synced && !localChanged && trustRemoteDeletes;
        if (deletedElsewhere) {
          if (await applyLocal(null)) await local.deleteBase(path);
        } else {
          const rev = await remote.write(path, mine!, null);
          await local.putBase({ path, contents: mine!, rev });
          report.uploaded += 1;
        }
      } else if (mine === null && canDelete(path) && synced && !remoteChanged) {
        await remote.remove(path, theirs.rev);
        await local.deleteBase(path);
        report.uploaded += 1;
      } else if (!remoteChanged) {
        if (!localChanged) continue;
        // A data file missing here (cleared storage) comes back from the shared copy
        if (mine === null) {
          if (await applyLocal(base!.contents)) report.downloaded += 1;
          continue;
        }
        const rev = await remote.write(path, mine, theirs.rev);
        await local.putBase({ path, contents: mine, rev });
        report.uploaded += 1;
      } else {
        const raw = await remote.read(theirs);
        const theirContents = await normalize(path, raw);
        if (path.endsWith(".json")) JSON.parse(theirContents);
        const next =
          mine === null || (base !== null && !localChanged)
            ? theirContents
            : mergeFile(path, base?.contents ?? null, mine, theirContents);
        if (!(await applyLocal(next))) continue;

        let rev = theirs.rev;
        if (next !== raw) rev = await remote.write(path, next, theirs.rev);
        await local.putBase({ path, contents: next, rev });
        if (next === theirContents) {
          if (next !== mine) report.downloaded += 1;
        } else {
          report.merged += 1;
        }
      }
    } catch (err) {
      if (err instanceof ChangedElsewhereError) {
        retry = true;
      } else if (err instanceof SyntaxError) {
        report.skipped.push({ path, reason: "isn't valid JSON" });
      } else if (err instanceof Error && /different version/.test(err.message)) {
        report.skipped.push({ path, reason: err.message });
      } else {
        throw err;
      }
    }
  }
  return retry;
}
