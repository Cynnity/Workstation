import { invoke } from "@tauri-apps/api/core";
import { PREF_KEYS, db, getSetting, markForSync } from "./db";
import { recordFileName, syncAllToDropbox } from "./dropbox";
import { writeLatest } from "./writeQueue";

export type RuntimeEnvironment = "tauri" | "pwa-web";

export interface StorageStatus {
  environment: RuntimeEnvironment;
  adapterName: string;
  syncState: "local-only" | "ready" | "stubbed";
  detail: string;
}

/**
 * Smart adapter contract for hybrid Markdown (`pages/<id>.md`) + JSON (`data/*.json`)
 * persistence across Tauri desktop (local Dropbox folder) and GitHub Pages PWA
 * (IndexedDB + Dropbox OAuth 2.0 PKCE).
 */
export interface StorageAdapter {
  readonly environment: RuntimeEnvironment;
  readonly name: string;
  getStatus(): StorageStatus;
  readMarkdown(pageId: string): Promise<string | null>;
  writeMarkdown(pageId: string, content: string): Promise<void>;
  readJson<T>(fileName: string): Promise<T | null>;
  writeJson<T>(fileName: string, data: T): Promise<void>;
  /** Removes a note from this device. Files already synced to Dropbox are left alone. */
  deleteMarkdown(pageId: string): Promise<void>;
  syncNow(): Promise<{ synced: boolean; message: string }>;
}

/** Detects whether the shared frontend is executing inside Tauri v2 WebView. */
export function isTauriRuntime(): boolean {
  if (typeof window === "undefined") return false;
  return "__TAURI_INTERNALS__" in window || "__TAURI__" in window;
}

/** IndexedDB half of every write; both adapters keep a full local copy. */
async function putPage(pageId: string, content: string): Promise<void> {
  const existing = await db.pages.get(pageId);
  await db.pages.put({
    id: pageId,
    tab: existing?.tab ?? "journal",
    title: existing?.title ?? "Untitled",
    markdown: content,
    tags: existing?.tags ?? [],
    updatedAt: Date.now(),
  });
}

async function putRecord(fileName: string, data: unknown): Promise<void> {
  await db.records.put({
    id: `json:${fileName}`,
    collection: "misc",
    payload: data as Record<string, unknown>,
    updatedAt: Date.now(),
  });
}

async function readLocalMarkdown(pageId: string): Promise<string | null> {
  const page = await db.pages.get(pageId);
  return page?.markdown ?? null;
}

async function readLocalJson<T>(fileName: string): Promise<T | null> {
  const record = await db.records.get(`json:${fileName}`);
  return (record?.payload as T | undefined) ?? null;
}

async function deleteLocalMarkdown(pageId: string): Promise<void> {
  const path = `pages/${pageId}.md`;
  await writeLatest(path, async () => {
    await db.pages.delete(pageId);
    await db.syncQueue.where("targetPath").equals(path).delete();
  });
}

async function listLocalFiles(): Promise<{ path: string; contents: string }[]> {
  const [pages, records] = await Promise.all([
    db.pages.toArray(),
    db.records.toArray(),
  ]);
  return [
    ...pages.map((p) => ({ path: `pages/${p.id}.md`, contents: p.markdown })),
    ...records.map((r) => ({
      path: `data/${recordFileName(r.id)}`,
      contents: JSON.stringify(r.payload, null, 2),
    })),
  ];
}

class TauriDropboxFsAdapter implements StorageAdapter {
  readonly environment: RuntimeEnvironment = "tauri";
  readonly name = "Tauri Local FS (Dropbox)";

  getStatus(): StorageStatus {
    return {
      environment: this.environment,
      adapterName: this.name,
      syncState: "ready",
      detail: "IndexedDB + Rust local Dropbox FS mirror",
    };
  }

  private async getBaseDir(): Promise<string> {
    return getSetting<string>(PREF_KEYS.dropboxFolder, "");
  }

  private readDisk(baseDir: string, relPath: string): Promise<string | null> {
    return invoke<string | null>("read_workstation_file", { baseDir, relPath });
  }

  private writeDisk(
    baseDir: string,
    relPath: string,
    contents: string,
  ): Promise<void> {
    return invoke("write_workstation_file", { baseDir, relPath, contents });
  }

  /** Writes to the folder if one is set; otherwise (or on failure) queues it. */
  private async mirror(relPath: string, contents: string): Promise<void> {
    const baseDir = await this.getBaseDir();
    if (baseDir) {
      try {
        await this.writeDisk(baseDir, relPath, contents);
        return;
      } catch (err) {
        console.warn(`[tauri-fs] Queued ${relPath}:`, err);
      }
    }
    await markForSync(relPath);
  }

  async readMarkdown(pageId: string): Promise<string | null> {
    const baseDir = await this.getBaseDir();
    if (baseDir) {
      try {
        const disk = await this.readDisk(baseDir, `pages/${pageId}.md`);
        if (disk !== null) return disk;
      } catch (err) {
        console.warn("[tauri-fs] readMarkdown fallback to IndexedDB:", err);
      }
    }
    return readLocalMarkdown(pageId);
  }

  writeMarkdown(pageId: string, content: string): Promise<void> {
    const path = `pages/${pageId}.md`;
    return writeLatest(path, async () => {
      await putPage(pageId, content);
      await this.mirror(path, content);
    });
  }

  async readJson<T>(fileName: string): Promise<T | null> {
    const baseDir = await this.getBaseDir();
    if (baseDir) {
      try {
        const disk = await this.readDisk(baseDir, `data/${fileName}`);
        if (disk !== null) return JSON.parse(disk) as T;
      } catch (err) {
        console.warn("[tauri-fs] readJson fallback to IndexedDB:", err);
      }
    }
    return readLocalJson<T>(fileName);
  }

  writeJson<T>(fileName: string, data: T): Promise<void> {
    const path = `data/${fileName}`;
    return writeLatest(path, async () => {
      await putRecord(fileName, data);
      await this.mirror(path, JSON.stringify(data, null, 2));
    });
  }

  deleteMarkdown(pageId: string): Promise<void> {
    return deleteLocalMarkdown(pageId);
  }

  /**
   * Prepares a newly chosen folder: copies up files it doesn't have yet and
   * never touches ones it does, so data from another computer is kept.
   */
  async adoptFolder(baseDir: string): Promise<{ added: number; kept: number }> {
    let added = 0;
    let kept = 0;
    for (const file of await listLocalFiles()) {
      if ((await this.readDisk(baseDir, file.path)) === null) {
        await this.writeDisk(baseDir, file.path, file.contents);
        added += 1;
      } else {
        kept += 1;
      }
    }
    return { added, kept };
  }

  async syncNow(): Promise<{ synced: boolean; message: string }> {
    const baseDir = await this.getBaseDir();
    if (!baseDir) {
      return {
        synced: false,
        message: "Set your local Dropbox folder path in the Sync Hub first.",
      };
    }
    const files = await listLocalFiles();
    for (const file of files) {
      await this.writeDisk(baseDir, file.path, file.contents);
    }
    await db.syncQueue.clear();
    return {
      synced: true,
      message: `Mirrored ${files.length} files to your Dropbox folder.`,
    };
  }
}

class IndexedDbDropboxApiAdapter implements StorageAdapter {
  readonly environment: RuntimeEnvironment = "pwa-web";
  readonly name = "IndexedDB + Dropbox PKCE";

  getStatus(): StorageStatus {
    return {
      environment: this.environment,
      adapterName: this.name,
      syncState: "ready",
      detail: "Offline-first IndexedDB · Dropbox PKCE & Backup ready",
    };
  }

  readMarkdown(pageId: string): Promise<string | null> {
    return readLocalMarkdown(pageId);
  }

  writeMarkdown(pageId: string, content: string): Promise<void> {
    const path = `pages/${pageId}.md`;
    return writeLatest(path, async () => {
      await putPage(pageId, content);
      await markForSync(path);
    });
  }

  readJson<T>(fileName: string): Promise<T | null> {
    return readLocalJson<T>(fileName);
  }

  writeJson<T>(fileName: string, data: T): Promise<void> {
    const path = `data/${fileName}`;
    return writeLatest(path, async () => {
      await putRecord(fileName, data);
      await markForSync(path);
    });
  }

  deleteMarkdown(pageId: string): Promise<void> {
    return deleteLocalMarkdown(pageId);
  }

  async syncNow(): Promise<{ synced: boolean; message: string }> {
    const res = await syncAllToDropbox();
    return { synced: res.uploaded > 0, message: res.message };
  }
}

const tauriAdapter = isTauriRuntime() ? new TauriDropboxFsAdapter() : null;

export const storage: StorageAdapter =
  tauriAdapter ?? new IndexedDbDropboxApiAdapter();

/** Points the desktop app at a folder without overwriting anything in it. */
export async function adoptDesktopFolder(
  baseDir: string,
): Promise<{ added: number; kept: number }> {
  if (!tauriAdapter) return { added: 0, kept: 0 };
  return tauriAdapter.adoptFolder(baseDir);
}
