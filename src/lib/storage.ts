import { db } from "./db";
import { announceExternalChange, announceSave } from "./sync/fileEvents";
import type { LocalStore, SyncBase } from "./sync/engine";
import { serializeJson } from "./sync/merge";
import { writeLatest } from "./writeQueue";

/** Detects whether the shared frontend is executing inside Tauri v2 WebView. */
export function isTauriRuntime(): boolean {
  if (typeof window === "undefined") return false;
  return "__TAURI_INTERNALS__" in window || "__TAURI__" in window;
}

const DAILY_PREFIX = "daily-";
const RECORD_PREFIX = "json:";
/** Set aside by a failed load; only useful on the device that hit it */
const LOCAL_ONLY_FILE = /^invalid-/;

const pageIdOf = (path: string) => path.slice("pages/".length, -".md".length);
const recordIdOf = (path: string) =>
  `${RECORD_PREFIX}${path.slice("data/".length)}`;

/** Paths this app reads and writes; anything else in a shared folder is ignored. */
export function isWorkstationPath(path: string): boolean {
  return (
    /^pages\/[^/\\]+\.md$/.test(path) || /^data\/[^/\\]+\.json$/.test(path)
  );
}

async function readFile(path: string): Promise<string | null> {
  if (path.startsWith("pages/")) {
    return (await db.pages.get(pageIdOf(path)))?.markdown ?? null;
  }
  const record = await db.records.get(recordIdOf(path));
  return record ? serializeJson(record.payload) : null;
}

async function putFile(path: string, contents: string | null): Promise<void> {
  if (path.startsWith("pages/")) {
    const id = pageIdOf(path);
    if (contents === null) {
      await db.pages.delete(id);
      return;
    }
    const existing = await db.pages.get(id);
    const isReflection = id.startsWith(DAILY_PREFIX);
    await db.pages.put({
      id,
      tab: existing?.tab ?? "journal",
      title:
        existing?.title ??
        (isReflection
          ? `Daily Reflection · ${id.slice(DAILY_PREFIX.length)}`
          : "Untitled"),
      markdown: contents,
      tags: existing?.tags ?? (isReflection ? ["daily-reflection"] : []),
      updatedAt: Date.now(),
    });
    return;
  }
  const id = recordIdOf(path);
  if (contents === null) {
    await db.records.delete(id);
    return;
  }
  await db.records.put({
    id,
    collection: "misc",
    payload: JSON.parse(contents) as Record<string, unknown>,
    updatedAt: Date.now(),
  });
}

const saveListeners = new Set<() => void>();

/** Called after every local save, so a sync can be scheduled. */
export function onLocalSave(listener: () => void): () => void {
  saveListeners.add(listener);
  return () => {
    saveListeners.delete(listener);
  };
}

function save(path: string, contents: string | null): Promise<void> {
  return writeLatest(path, async () => {
    const previous = await db.transaction(
      "rw",
      [db.pages, db.records],
      async () => {
        const before = await readFile(path);
        if (before !== contents) await putFile(path, contents);
        return before;
      },
    );
    if (previous === contents) return;
    announceSave({ path, previous, next: contents });
    for (const listener of saveListeners) listener();
  });
}

/**
 * Notes (`pages/<id>.md`) and module data (`data/*.json`), kept in IndexedDB.
 * `src/lib/sync` copies them to and from Dropbox.
 */
export const storage = {
  readMarkdown: (pageId: string) => readFile(`pages/${pageId}.md`),
  writeMarkdown: (pageId: string, content: string) =>
    save(`pages/${pageId}.md`, content),
  deleteMarkdown: (pageId: string) => save(`pages/${pageId}.md`, null),

  async readJson<T>(fileName: string): Promise<T | null> {
    const record = await db.records.get(`${RECORD_PREFIX}${fileName}`);
    return (record?.payload as T | undefined) ?? null;
  },
  /** Names of the data files that start with this */
  async listJson(prefix: string): Promise<string[]> {
    const keys = await db.records.where("id").startsWith(`${RECORD_PREFIX}${prefix}`).primaryKeys();
    return keys.map((key) => String(key).slice(RECORD_PREFIX.length));
  },
  writeJson: (fileName: string, data: unknown) =>
    save(`data/${fileName}`, serializeJson(data)),

  /** Changes a file from outside its screen, unless it was edited meanwhile. */
  async replaceFile(
    path: string,
    expected: string | null,
    next: string | null,
  ): Promise<boolean> {
    const replaced = await db.transaction(
      "rw",
      [db.pages, db.records],
      async () => {
        if ((await readFile(path)) !== expected) return false;
        await putFile(path, next);
        return true;
      },
    );
    if (replaced) announceExternalChange({ path, previous: expected, next });
    return replaced;
  },

  /**
   * Remembers starter content as "never edited", so connecting a new device
   * takes the synced data instead of mixing the samples into it.
   */
  async markAsStarter(path: string, contents: string): Promise<void> {
    await db.transaction("rw", db.syncBases, async () => {
      if (await db.syncBases.get(path)) return;
      await db.syncBases.put({ path, contents, rev: null });
    });
  },
};

export const localFiles: LocalStore = {
  async listFiles() {
    const [pages, records] = await Promise.all([
      db.pages.toArray(),
      db.records.toArray(),
    ]);
    const files = new Map<string, string>();
    for (const page of pages) files.set(`pages/${page.id}.md`, page.markdown);
    for (const record of records) {
      if (!record.id.startsWith(RECORD_PREFIX)) continue;
      const name = record.id.slice(RECORD_PREFIX.length);
      if (LOCAL_ONLY_FILE.test(name)) continue;
      files.set(`data/${name}`, serializeJson(record.payload));
    }
    return files;
  },
  replaceFile: storage.replaceFile,
  listBases: () => db.syncBases.toArray(),
  async putBase(base: SyncBase) {
    await db.syncBases.put(base);
  },
  async deleteBase(path: string) {
    await db.syncBases.delete(path);
  },
};
