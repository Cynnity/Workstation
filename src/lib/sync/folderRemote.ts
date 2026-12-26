import { invoke } from "@tauri-apps/api/core";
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
