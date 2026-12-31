import { invoke } from "@tauri-apps/api/core";
import { isBackupName, type BackupStore } from "../backups";
import { isWorkstationPath } from "../storage";
import {
  ChangedElsewhereError,
  type RemoteEntry,
  type RemoteStore,
} from "./engine";

/** Must match `CHANGED` in src-tauri/src/lib.rs */
const CHANGED = "changed-elsewhere";

async function call<T>(command: string, args: Record<string, unknown>): Promise<T> {
  try {
    return await invoke<T>(command, args);
  } catch (err) {
    if (err === CHANGED) throw new ChangedElsewhereError();
    throw typeof err === "string" ? new Error(err) : err;
  }
}

/** A folder on this computer, usually one the Dropbox app keeps in sync. */
export function folderRemote(baseDir: string): RemoteStore {
  return {
    async list() {
      const entries = await call<RemoteEntry[]>("list_workstation_files", {
        baseDir,
      });
      return entries.filter((e) => isWorkstationPath(e.path));
    },
    async read({ path }) {
      const contents = await call<string | null>("read_workstation_file", {
        baseDir,
        relPath: path,
      });
      if (contents === null) throw new ChangedElsewhereError();
      return contents;
    },
    write: (path, contents, expectedRev) =>
      call<string>("write_workstation_file", {
        baseDir,
        relPath: path,
        contents,
        expectedRev,
      }),
    remove: (path, expectedRev) =>
      call<void>("delete_workstation_file", {
        baseDir,
        relPath: path,
        expectedRev,
      }),
  };
}

const BACKUPS = "backups/";

/** The `backups` folder inside it, which a sync never looks at. */
export function folderBackups(baseDir: string): BackupStore {
  const files = folderRemote(baseDir);
  return {
    async list() {
      const entries = await call<RemoteEntry[]>("list_workstation_backups", { baseDir });
      return entries
        .map(({ path, rev }) => ({ name: path.slice(BACKUPS.length), rev }))
        .filter((e) => isBackupName(e.name));
    },
    read: ({ name, rev }) => files.read({ path: BACKUPS + name, rev }),
    write: (name, contents, expectedRev) => files.write(BACKUPS + name, contents, expectedRev),
    remove: ({ name, rev }) => files.remove(BACKUPS + name, rev),
  };
}
