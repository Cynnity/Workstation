import { getTodayDateKey } from "@/config/widgets";
import { downloadTextFile } from "@/lib/download";
import { parseBackup, saveExtraBackup, type BackupEntry } from "./backups";
import { PREF_KEYS, getSetting, setSetting } from "./db";
import { exportFullBackupJson, importFullBackupJson } from "./dropbox";
import { syncNow } from "./sync";
import { oneBackupAtATime, updateBackupState } from "./sync/autoBackup";
import { findRemote, type Remote } from "./sync/remote";

/** The data from before a restore that couldn't be kept in Dropbox */
interface LocalCopy {
  at: number;
  contents: string;
}

const NOT_CONNECTED = "Connect Dropbox first.";

/** Saves a backup file to this device's downloads. */
export async function downloadBackup(): Promise<void> {
  downloadTextFile(
    `workstation-backup-${getTodayDateKey()}.json`,
    await exportFullBackupJson(),
    "application/json",
  );
  await updateBackupState({ savedAt: Date.now() });
}

async function syncFirst(): Promise<void> {
  const { phase } = await syncNow();
  if (phase === "offline") throw new Error("You’re offline. Try again when you’re connected.");
}

/** Saves an extra backup in Dropbox, with the newest data from every device. */
export async function backUpNow(): Promise<void> {
  const remote = await findRemote();
  if (!remote) throw new Error(NOT_CONNECTED);
  await syncFirst();
  await oneBackupAtATime(async () =>
    saveExtraBackup(remote.backups, await exportFullBackupJson(), new Date(), false),
  );
  await updateBackupState({ savedAt: Date.now() });
}

/** The backups in Dropbox, newest first. */
export async function listBackups(): Promise<BackupEntry[]> {
  const remote = await findRemote();
  return remote ? remote.backups.list() : [];
}

export async function readBackup(entry: BackupEntry): Promise<string> {
  const remote = await findRemote();
  if (!remote) throw new Error(NOT_CONNECTED);
  return remote.backups.read(entry);
}

export const localCopy = () => getSetting<LocalCopy | null>(PREF_KEYS.beforeRestore, null);

/** Puts the current data somewhere safe. Fails if it can't, so nothing is replaced. */
async function keepCurrent(remote: Remote | null): Promise<void> {
  const contents = await exportFullBackupJson();
  parseBackup(contents);
  const now = new Date();
  if (remote) {
    try {
      await oneBackupAtATime(() => saveExtraBackup(remote.backups, contents, now, true));
      return;
    } catch (err) {
      console.warn("[backup] Keeping the current data on this device instead:", err);
    }
  }
  await setSetting(PREF_KEYS.beforeRestore, { at: now.getTime(), contents } satisfies LocalCopy);
}

/**
 * Replaces what's in the app with a backup. The devices are synced just before,
 * so the restored data counts as the newest change everywhere, and just after.
 */
export async function restoreBackup(raw: string, options: { settings: boolean }): Promise<void> {
  parseBackup(raw);
  const remote = await findRemote();
  if (remote && (await syncNow()).phase !== "idle") {
    // Changes this device hasn't seen could mix with the restored data later
    throw new Error(
      "Nothing was changed: your devices have to sync first. Try again when you’re online, or disconnect Dropbox to restore on this device only.",
    );
  }
  await keepCurrent(remote);
  await importFullBackupJson(raw, options);
  if (remote) await syncNow();
}

