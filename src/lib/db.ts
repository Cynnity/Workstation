import Dexie, { type EntityTable } from "dexie";
import { getTodayDateKey } from "../config/widgets";
import type {
  ActivityEntry,
  FocusModeConfig,
  TabId,
} from "../types/workstation";
import type { SyncBase } from "./sync/engine";
import { serializeJson } from "./sync/merge";
import { activityFromLegacy, layoutsFromLegacy } from "./workspaceFiles";

export interface SettingRecord {
  key: string;
  value: unknown;
  updatedAt: number;
}

export interface PageRecord {
  id: string;
  tab: TabId;
  title: string;
  /** Hybrid storage mirrors Markdown body to pages/<id>.md in Phase 4 */
  markdown: string;
  tags: string[];
  updatedAt: number;
}

export interface StructuredRecord {
  id: string;
  /** Logical collection mapped to data/<collection>.json in Phase 4 */
  collection: "budget" | "planner" | "workouts" | "journal" | "anime" | "misc";
  payload: Record<string, unknown>;
  updatedAt: number;
}

export class WorkstationDB extends Dexie {
  settings!: EntityTable<SettingRecord, "key">;
  focusModes!: EntityTable<FocusModeConfig, "id">;
  pages!: EntityTable<PageRecord, "id">;
  records!: EntityTable<StructuredRecord, "id">;
  activityLog!: EntityTable<ActivityEntry, "date">;
  /** Last version of each file that this device and Dropbox agreed on */
  syncBases!: EntityTable<SyncBase, "path">;

  constructor() {
    super("my-workstation-db");

    this.version(1).stores({
      settings: "key, updatedAt",
      focusModes: "id, label",
      pages: "id, tab, updatedAt",
      records: "id, collection, updatedAt",
      syncQueue: "++id, targetPath, createdAt",
    });

    this.version(2).stores({
      settings: "key, updatedAt",
      focusModes: "id, label",
      pages: "id, tab, updatedAt",
      records: "id, collection, updatedAt",
      syncQueue: "++id, targetPath, createdAt",
      activityLog: "date, count, updatedAt",
    });

    // syncBases replaced the old one-way upload queue
    this.version(3).stores({ syncBases: "path", syncQueue: null });

    // Layouts and activity became files, so they sync like everything else.
    // The two old tables stay behind untouched as a fallback copy.
    this.version(4)
      .stores({ settings: "key, updatedAt" })
      .upgrade(async (tx) => {
        const [modes, rows, seed] = await Promise.all([
          tx.table<FocusModeConfig>("focusModes").toArray(),
          tx.table<ActivityEntry>("activityLog").toArray(),
          tx.table<SettingRecord>("settings").get("ui.layoutSeedVersion"),
        ]);
        const deviceId = makeDeviceId();
        await tx.table("settings").put({
          key: PREF_KEYS.deviceId,
          value: deviceId,
          updatedAt: Date.now(),
        });
        const layouts = layoutsFromLegacy(modes, Number(seed?.value ?? 0));
        const files = { "layouts.json": layouts, "activity.json": activityFromLegacy(rows, deviceId) };
        for (const [name, payload] of Object.entries(files)) {
          await tx.table("records").put({
            id: `json:${name}`,
            collection: "misc",
            payload,
            updatedAt: Date.now(),
          });
        }
        // Never customised here: another device's layout should win
        if (layouts.updatedAt === 0) {
          await tx.table("syncBases").put({
            path: "data/layouts.json",
            contents: serializeJson(layouts),
            rev: null,
          });
        }
      });
  }
}

export const PREF_KEYS = {
  activeTab: "ui.activeTab",
  activeFocusMode: "ui.activeFocusMode",
  sidebarCollapsed: "ui.sidebarCollapsed",
  density: "ui.density",
  surface: "ui.surface",
  accentPreset: "ui.accentPreset",
  soundEnabled: "ui.soundEnabled",
  dropboxFolder: "sync.dropboxFolder",
  syncRemoteId: "sync.remoteId",
  lastSyncAt: "sync.lastSyncAt",
  deviceId: "sync.deviceId",
  /** What this device knows about the automatic backups */
  backupState: "backup.state",
  /** The data from before the last restore, when it couldn't go to Dropbox */
  beforeRestore: "backup.beforeRestore",
} as const;

const makeDeviceId = () => crypto.randomUUID().slice(0, 8);

export const db = new WorkstationDB();

/** Ensures the initial preference keys exist on first boot. */
export async function ensureSeedData(): Promise<void> {
  const now = Date.now();
  const defaults: SettingRecord[] = [
    { key: PREF_KEYS.activeTab, value: "homescreen", updatedAt: now },
    { key: PREF_KEYS.activeFocusMode, value: "default", updatedAt: now },
    { key: PREF_KEYS.sidebarCollapsed, value: false, updatedAt: now },
    { key: PREF_KEYS.density, value: "cozy", updatedAt: now },
    { key: PREF_KEYS.surface, value: "charcoal", updatedAt: now },
    { key: PREF_KEYS.accentPreset, value: "auto", updatedAt: now },
    { key: PREF_KEYS.soundEnabled, value: false, updatedAt: now },
  ];

  await db.transaction("rw", db.settings, async () => {
    for (const entry of defaults) {
      const found = await db.settings.get(entry.key);
      if (!found) {
        await db.settings.put(entry);
      }
    }
  });
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const record = await db.settings.get(key);
  return record ? (record.value as T) : fallback;
}

export async function setSetting<T>(key: string, value: T): Promise<void> {
  await db.settings.put({ key, value, updatedAt: Date.now() });
}

/** Tells this device's activity apart from the others'. */
export function getDeviceId(): Promise<string> {
  return db.transaction("rw", db.settings, async () => {
    const saved = await db.settings.get(PREF_KEYS.deviceId);
    if (saved) return saved.value as string;
    const value = makeDeviceId();
    await db.settings.put({ key: PREF_KEYS.deviceId, value, updatedAt: Date.now() });
    return value;
  });
}

export function dailyReflectionPageId(dateKey = getTodayDateKey()): string {
  return `daily-${dateKey}`;
}
