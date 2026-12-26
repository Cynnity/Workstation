import { PREF_KEYS, db, getSetting, setSetting } from "../db";
import { getDropboxConfig } from "../dropbox";
import { convertLegacyNotes, toNoteMarkdown } from "../legacyNotes";
import { isTauriRuntime, localFiles, onLocalSave } from "../storage";
import { dropboxRemote } from "./dropboxRemote";
import { runSync, type RemoteStore, type SyncReport } from "./engine";
import { folderRemote } from "./folderRemote";

export interface SyncStatus {
  /** "off" until a Dropbox account or folder is connected */
  phase: "off" | "idle" | "syncing" | "offline" | "error";
  message: string;
  lastSyncAt: number | null;
}

const SAVE_DELAY_MS = 4_000;
const POLL_MS = 2 * 60_000;

let status: SyncStatus = {
  phase: "off",
  message: "Saved on this device only",
  lastSyncAt: null,
};
const listeners = new Set<() => void>();

function setStatus(patch: Partial<SyncStatus>): void {
  status = { ...status, ...patch };
  for (const listener of listeners) listener();
}

export const syncStatusStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  get: () => status,
};

async function findRemote(): Promise<{ id: string; store: RemoteStore } | null> {
  if (isTauriRuntime()) {
    const folder = await getSetting<string>(PREF_KEYS.dropboxFolder, "");
    if (folder) return { id: `folder:${folder}`, store: folderRemote(folder) };
  }
  const { accessToken, appKey, accountId } = await getDropboxConfig();
  if (!accessToken) return null;
  return { id: `dropbox:${appKey}:${accountId ?? ""}`, store: dropboxRemote };
}

/**
 * Forgets what was agreed with a previous account or folder. Without this,
 * files missing from the new one would look as if they had been deleted there.
 */
async function resetHistoryIfRemoteChanged(id: string): Promise<void> {
  if ((await getSetting(PREF_KEYS.syncRemoteId, "")) === id) return;
  await db.syncBases.filter((base) => base.rev !== null).delete();
  await setSetting(PREF_KEYS.syncRemoteId, id);
}

function describe(report: SyncReport): string {
  const parts = [
    report.uploaded && `${report.uploaded} sent`,
    report.downloaded && `${report.downloaded} received`,
    report.merged && `${report.merged} merged`,
  ].filter(Boolean);
  const summary = parts.length ? `Synced: ${parts.join(", ")}.` : "Up to date.";
  const problems = report.skipped
    .map(({ path, reason }) => `${path || "Some files"} ${reason}`.trim())
    .join("; ");
  return problems ? `${summary} Skipped: ${problems}.` : summary;
}

/** Two windows syncing at once would race each other. */
async function exclusively(task: () => Promise<void>): Promise<void> {
  if (!navigator.locks) return task();
  await navigator.locks.request("workstation-sync", task);
}

let running: Promise<SyncStatus> | null = null;
let again = false;

async function performSync(): Promise<void> {
  const remote = await findRemote();
  if (!remote) {
    setStatus({ phase: "off", message: "Saved on this device only" });
    return;
  }
  setStatus({ phase: "syncing", message: "Syncing…" });
  try {
    await exclusively(async () => {
      // Both sides must be in the same format before they are compared
      await convertLegacyNotes();
      await resetHistoryIfRemoteChanged(remote.id);
      const report = await runSync(localFiles, remote.store, async (path, contents) =>
        path.startsWith("pages/") ? toNoteMarkdown(contents) : contents,
      );
      const lastSyncAt = Date.now();
      await setSetting(PREF_KEYS.lastSyncAt, lastSyncAt);
      setStatus({
        phase: report.skipped.length ? "error" : "idle",
        message: describe(report),
        lastSyncAt,
      });
    });
  } catch (err) {
    const offline = !navigator.onLine || err instanceof TypeError;
    if (!offline) console.warn("[sync] Failed:", err);
    setStatus(
      offline
        ? { phase: "offline", message: "Offline. Changes will sync later." }
        : {
            phase: "error",
            message: err instanceof Error ? err.message : "Sync failed.",
          },
    );
  }
}

/** Syncs now; calls made while one is running share a single follow-up run. */
export function syncNow(): Promise<SyncStatus> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        await performSync();
      } while (again);
      return status;
    } finally {
      running = null;
    }
  })();
  return running;
}

/** Points the desktop app at a folder; an empty string disconnects it. */
export async function connectFolder(folder: string): Promise<SyncStatus> {
  // Fails here, before anything is saved, if the folder can't be used
  if (folder) await folderRemote(folder).list();
  await setSetting(PREF_KEYS.dropboxFolder, folder);
  return syncNow();
}

/** Keeps things in sync in the background. Returns a cleanup function. */
export function startAutoSync(): () => void {
  let timer = 0;
  const soon = () => {
    if (status.phase === "off") return;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void syncNow(), SAVE_DELAY_MS);
  };
  const now = () => {
    if (status.phase !== "off") void syncNow();
  };
  const pollIfVisible = () => {
    if (document.visibilityState === "visible") now();
  };

  const stopListening = onLocalSave(soon);
  window.addEventListener("online", now);
  // Both ways: send edits when leaving, fetch new ones when coming back
  document.addEventListener("visibilitychange", now);
  const poll = window.setInterval(pollIfVisible, POLL_MS);
  void (async () => {
    setStatus({
      lastSyncAt: await getSetting<number | null>(PREF_KEYS.lastSyncAt, null),
    });
    await syncNow();
  })();

  return () => {
    stopListening();
    window.removeEventListener("online", now);
    document.removeEventListener("visibilitychange", now);
    window.clearInterval(poll);
    window.clearTimeout(timer);
  };
}
