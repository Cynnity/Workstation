import { getValidAccessToken } from "../dropbox";
import { isBackupName, type BackupStore } from "../backups";
import { isWorkstationPath } from "../storage";
import {
  ChangedElsewhereError,
  type RemoteEntry,
  type RemoteStore,
} from "./engine";

interface ListResult {
  entries: { ".tag": string; name: string; rev?: string }[];
  cursor: string;
  has_more: boolean;
}

const API = "https://api.dropboxapi.com/2";
const CONTENT = "https://content.dropboxapi.com/2";
const MAX_RETRIES = 3;

/** HTTP headers are Latin-1, so other characters in file names are escaped. */
function headerJson(value: unknown): string {
  return JSON.stringify(value).replace(
    /[\u007f-\uffff]/g,
    (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
}

async function explain(res: Response): Promise<string> {
  return res.text().catch(() => "");
}

async function request(url: string, init: RequestInit): Promise<Response> {
  const token = await getValidAccessToken();
  if (!token) throw new Error("Dropbox isn't connected.");
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, {
      ...init,
      headers: { ...init.headers, Authorization: `Bearer ${token}` },
    });
    if (res.status !== 429 || attempt >= MAX_RETRIES) return res;
    const seconds = Number(res.headers.get("Retry-After")) || 2 ** attempt;
    await new Promise((r) => setTimeout(r, seconds * 1000));
  }
}

async function fail(res: Response, detail: string): Promise<never> {
  if (detail.includes("missing_scope")) {
    throw new Error(
      "Dropbox needs more access: in your Dropbox app's Permissions tab, tick files.metadata.read, files.content.read and files.content.write. Then disconnect and connect again.",
    );
  }
  if (res.status === 401) {
    throw new Error("Dropbox sign-in expired. Disconnect and connect again.");
  }
  if (detail.includes("insufficient_space")) {
    throw new Error("Your Dropbox is full.");
  }
  throw new Error(`Dropbox request failed (${res.status}).`);
}

async function rpc<T>(endpoint: string, body: unknown): Promise<T | null> {
  const res = await request(`${API}/${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (res.ok) return (await res.json()) as T;
  const detail = await explain(res);
  if (res.status === 409 && detail.includes("not_found")) return null;
  if (res.status === 409 && detail.includes("conflict")) {
    throw new ChangedElsewhereError();
  }
  return fail(res, detail);
}

async function listFolder(
  folder: "pages" | "data" | "backups",
  isWanted: (path: string) => boolean,
): Promise<RemoteEntry[]> {
  const found: RemoteEntry[] = [];
  let page = await rpc<ListResult>("files/list_folder", { path: `/${folder}` });
  while (page) {
    for (const entry of page.entries) {
      const path = `${folder}/${entry.name}`;
      if (entry[".tag"] === "file" && entry.rev && isWanted(path)) {
        found.push({ path, rev: entry.rev });
      }
    }
    if (!page.has_more) break;
    page = await rpc<ListResult>("files/list_folder/continue", {
      cursor: page.cursor,
    });
  }
  return found;
}

export const dropboxRemote: RemoteStore = {
  async list() {
    return [
      ...(await listFolder("data", isWorkstationPath)),
      ...(await listFolder("pages", isWorkstationPath)),
    ];
  },

  async read({ rev }) {
    // Asking for the listed revision, not the path, avoids reading a newer one
    const res = await request(`${CONTENT}/files/download`, {
      method: "POST",
      headers: { "Dropbox-API-Arg": headerJson({ path: `rev:${rev}` }) },
    });
    if (res.ok) return res.text();
    const detail = await explain(res);
    if (res.status === 409) throw new ChangedElsewhereError();
    return fail(res, detail);
  },

  async write(path, contents, expectedRev) {
    const res = await request(`${CONTENT}/files/upload`, {
      method: "POST",
      headers: {
        "Content-Type": "application/octet-stream",
        "Dropbox-API-Arg": headerJson({
          path: `/${path}`,
          mode: expectedRev ? { ".tag": "update", update: expectedRev } : "add",
          autorename: false,
          strict_conflict: true,
          mute: true,
        }),
      },
      body: contents,
    });
    if (res.ok) return ((await res.json()) as { rev: string }).rev;
    const detail = await explain(res);
    if (res.status === 409 && detail.includes("conflict")) {
      throw new ChangedElsewhereError();
    }
    return fail(res, detail);
  },

  async remove(path, expectedRev) {
    await rpc("files/delete_v2", { path: `/${path}`, parent_rev: expectedRev });
  },
};

const BACKUPS = "backups/";

/** Next to the synced folders, but never part of a sync. */
export const dropboxBackups: BackupStore = {
  async list() {
    const entries = await listFolder("backups", (path) => isBackupName(path.slice(BACKUPS.length)));
    return entries.map(({ path, rev }) => ({ name: path.slice(BACKUPS.length), rev }));
  },
  read: ({ name, rev }) => dropboxRemote.read({ path: BACKUPS + name, rev }),
  write: (name, contents, expectedRev) => dropboxRemote.write(BACKUPS + name, contents, expectedRev),
  remove: ({ name, rev }) => dropboxRemote.remove(BACKUPS + name, rev),
};
