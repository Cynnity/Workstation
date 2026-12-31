import type { BackupStore } from "../backups";
import { PREF_KEYS, getSetting } from "../db";
import { getDropboxConfig } from "../dropbox";
import { isTauriRuntime } from "../storage";
import { dropboxBackups, dropboxRemote } from "./dropboxRemote";
import type { RemoteStore } from "./engine";
import { folderBackups, folderRemote } from "./folderRemote";

export interface Remote {
  /** Tells one Dropbox account or folder from another */
  id: string;
  store: RemoteStore;
  backups: BackupStore;
}

/** The connected Dropbox account or folder, if any. */
export async function findRemote(): Promise<Remote | null> {
  if (isTauriRuntime()) {
    const folder = await getSetting<string>(PREF_KEYS.dropboxFolder, "");
    if (folder) return { id: `folder:${folder}`, store: folderRemote(folder), backups: folderBackups(folder) };
  }
  const { accessToken, appKey, accountId } = await getDropboxConfig();
  if (!accessToken) return null;
  return { id: `dropbox:${appKey}:${accountId ?? ""}`, store: dropboxRemote, backups: dropboxBackups };
}
