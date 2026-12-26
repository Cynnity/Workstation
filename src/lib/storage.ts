import { invoke } from "@tauri-apps/api/core";
import { PREF_KEYS, db, getSetting } from "./db";
import { syncAllToDropbox } from "./dropbox";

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
  syncNow(): Promise<{ synced: boolean; message: string }>;
}

/** Detects whether the shared frontend is executing inside Tauri v2 WebView. */
export function isTauriRuntime(): boolean {
  if (typeof window === "undefined") return false;
  return "__TAURI_INTERNALS__" in window || "__TAURI__" in window;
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

  async readMarkdown(pageId: string): Promise<string | null> {
    const baseDir = await this.getBaseDir();
    if (baseDir) {
      try {
        const disk = await invoke<string | null>("read_workstation_file", {
          baseDir,
          relPath: `pages/${pageId}.md`,
        });
        if (disk !== null) return disk;
      } catch (err) {
        console.warn("[tauri-fs] readMarkdown fallback to IndexedDB:", err);
      }
    }
    const page = await db.pages.get(pageId);
    return page?.markdown ?? null;
  }

  async writeMarkdown(pageId: string, content: string): Promise<void> {
    const existing = await db.pages.get(pageId);
    await db.pages.put({
      id: pageId,
      tab: existing?.tab ?? "journal",
      title: existing?.title ?? "Untitled",
      markdown: content,
      tags: existing?.tags ?? [],
      updatedAt: Date.now(),
    });
    const baseDir = await this.getBaseDir();
    if (baseDir) {
      try {
        await invoke("write_workstation_file", {
          baseDir,
          relPath: `pages/${pageId}.md`,
          contents: content,
        });
        return;
      } catch (err) {
        console.warn("[tauri-fs] writeMarkdown queued:", err);
      }
    }
    await db.syncQueue.add({
      targetPath: `pages/${pageId}.md`,
      operation: "write",
      createdAt: Date.now(),
    });
  }

  async readJson<T>(fileName: string): Promise<T | null> {
    const baseDir = await this.getBaseDir();
    if (baseDir) {
      try {
        const disk = await invoke<string | null>("read_workstation_file", {
          baseDir,
          relPath: `data/${fileName}`,
        });
        if (disk !== null) return JSON.parse(disk) as T;
      } catch (err) {
        console.warn("[tauri-fs] readJson fallback to IndexedDB:", err);
      }
    }
    const record = await db.records.get(`json:${fileName}`);
    return (record?.payload as T | undefined) ?? null;
  }

  async writeJson<T>(fileName: string, data: T): Promise<void> {
    await db.records.put({
      id: `json:${fileName}`,
      collection: "misc",
      payload: data as Record<string, unknown>,
      updatedAt: Date.now(),
    });
    const baseDir = await this.getBaseDir();
    if (baseDir) {
      try {
        await invoke("write_workstation_file", {
          baseDir,
          relPath: `data/${fileName}`,
          contents: JSON.stringify(data, null, 2),
        });
        return;
      } catch (err) {
        console.warn("[tauri-fs] writeJson queued:", err);
      }
    }
    await db.syncQueue.add({
      targetPath: `data/${fileName}`,
      operation: "write",
      createdAt: Date.now(),
    });
  }

  async syncNow(): Promise<{ synced: boolean; message: string }> {
    const baseDir = await this.getBaseDir();
    if (!baseDir) {
      return {
        synced: false,
        message: "Set your local Dropbox folder path in the Sync Hub first.",
      };
    }
    const [pages, records] = await Promise.all([
      db.pages.toArray(),
      db.records.toArray(),
    ]);
    for (const p of pages) {
      await invoke("write_workstation_file", {
        baseDir,
        relPath: `pages/${p.id}.md`,
        contents: p.markdown,
      });
    }
    for (const r of records) {
      const name = r.id.startsWith("json:") ? r.id.slice(5) : `${r.id}.json`;
      await invoke("write_workstation_file", {
        baseDir,
        relPath: `data/${name}`,
        contents: JSON.stringify(r.payload, null, 2),
      });
    }
    await db.syncQueue.clear();
    return {
      synced: true,
      message: `Mirrored ${pages.length} notes and ${records.length} data files to Dropbox folder.`,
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

  async readMarkdown(pageId: string): Promise<string | null> {
    const page = await db.pages.get(pageId);
    return page?.markdown ?? null;
  }

  async writeMarkdown(pageId: string, content: string): Promise<void> {
    const existing = await db.pages.get(pageId);
    await db.pages.put({
      id: pageId,
      tab: existing?.tab ?? "journal",
      title: existing?.title ?? "Untitled",
      markdown: content,
      tags: existing?.tags ?? [],
      updatedAt: Date.now(),
    });
    await db.syncQueue.add({
      targetPath: `pages/${pageId}.md`,
      operation: "write",
      createdAt: Date.now(),
    });
  }

  async readJson<T>(fileName: string): Promise<T | null> {
    const record = await db.records.get(`json:${fileName}`);
    return (record?.payload as T | undefined) ?? null;
  }

  async writeJson<T>(fileName: string, data: T): Promise<void> {
    await db.records.put({
      id: `json:${fileName}`,
      collection: "misc",
      payload: data as Record<string, unknown>,
      updatedAt: Date.now(),
    });
    await db.syncQueue.add({
      targetPath: `data/${fileName}`,
      operation: "write",
      createdAt: Date.now(),
    });
  }

  async syncNow(): Promise<{ synced: boolean; message: string }> {
    const res = await syncAllToDropbox();
    return { synced: res.uploaded > 0, message: res.message };
  }
}

export const storage: StorageAdapter = isTauriRuntime()
  ? new TauriDropboxFsAdapter()
  : new IndexedDbDropboxApiAdapter();
