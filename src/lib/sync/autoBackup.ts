import { saveWeeklyBackup, weeklyName, type BackupStore } from "../backups";
import { PREF_KEYS, getSetting, setSetting } from "../db";
import { exportFullBackupJson } from "../dropbox";

/** Kept on this device under `backup.state` */
export interface BackupState {
  /** When this device started counting, for the monthly reminder */
  since?: number;
  /** The newest backup this device made or saw, saved by hand or not */
  savedAt?: number;
  remindedAt?: number;
  /** The last weekly backup that was found to be in order, and where */
  weekly?: { name: string; remoteId: string };
  /** What got much smaller in it, compared with the week before */
  shrunk?: string[];
}

export interface BackupStatus {
  lastAt: number | null;
  /** Why the last try failed */
  problem: string | null;
  /** Sections that got much smaller, when that was just noticed */
  shrunk: string[];
}

let status: BackupStatus = { lastAt: null, problem: null, shrunk: [] };
const listeners = new Set<() => void>();

function setStatus(patch: Partial<BackupStatus>): void {
  status = { ...status, ...patch };
  for (const listener of listeners) listener();
}

export const backupStatusStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  get: () => status,
};

export const readBackupState = () => getSetting<BackupState>(PREF_KEYS.backupState, {});

export async function updateBackupState(patch: BackupState): Promise<void> {
  const next = { ...(await readBackupState()), ...patch };
  await setSetting(PREF_KEYS.backupState, next);
  setStatus({ lastAt: next.savedAt ?? null });
}

/** Two windows backing up at once would do the work twice. */
export async function oneBackupAtATime<T>(task: () => Promise<T>): Promise<T> {
  if (typeof navigator === "undefined" || !navigator.locks) return task();
  return navigator.locks.request("workstation-backup", task) as Promise<T>;
}

const RETRY_MS = 15 * 60_000;
let failedAt = 0;

export function resetBackupRetry(): void {
  failedAt = 0;
}

/** Saves this week's backup if no device has yet. Runs after a finished sync. */
export async function backupIfDue(remote: { id: string; backups: BackupStore }): Promise<void> {
  if (Date.now() - failedAt < RETRY_MS) return;
  try {
    await oneBackupAtATime(async () => {
      const now = new Date();
      const name = weeklyName(now);
      const { weekly, savedAt } = await readBackupState();
      if (weekly?.name === name && weekly.remoteId === remote.id) return;

      const result = await saveWeeklyBackup(remote.backups, exportFullBackupJson, now);
      await updateBackupState({
        weekly: { name, remoteId: remote.id },
        shrunk: result.shrunk,
        savedAt: Math.max(savedAt ?? 0, Date.parse(result.exportedAt) || 0),
      });
      setStatus({ problem: null, shrunk: result.shrunk });
    });
  } catch (err) {
    failedAt = Date.now();
    const offline = err instanceof TypeError || (typeof navigator !== "undefined" && navigator.onLine === false);
    if (offline) return;
    console.warn("[backup] Failed:", err);
    setStatus({ problem: err instanceof Error ? err.message : "The backup didn’t work." });
  }
}
