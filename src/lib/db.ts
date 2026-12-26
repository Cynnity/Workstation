import Dexie, { type EntityTable } from "dexie";
import { cloneFocusModes } from "../config/focusModes";
import { getTodayDateKey } from "../config/widgets";
import type {
  ActivityEntry,
  FocusModeConfig,
  TabId,
} from "../types/workstation";
import type { SyncBase } from "./sync/engine";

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
  }
}

export const db = new WorkstationDB();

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
  layoutVersion: "ui.layoutSeedVersion",
} as const;

const CURRENT_LAYOUT_SEED_VERSION = 5;

/** Ensures built-in Focus Modes and initial preference keys exist on first boot. */
export async function ensureSeedData(): Promise<void> {
  const existingCount = await db.focusModes.count();
  const layoutVersion = await db.settings.get(PREF_KEYS.layoutVersion);

  if (existingCount === 0) {
    await db.focusModes.bulkPut(cloneFocusModes());
    await db.settings.put({
      key: PREF_KEYS.layoutVersion,
      value: CURRENT_LAYOUT_SEED_VERSION,
      updatedAt: Date.now(),
    });
  } else if (
    !layoutVersion ||
    Number(layoutVersion.value) < CURRENT_LAYOUT_SEED_VERSION
  ) {
    // Bring existing Focus Modes up to date with newer tabs and widgets
    const from = Number(layoutVersion?.value ?? 0);
    const modes = await db.focusModes.toArray();
    const updated = modes.map((mode) => {
      // Steps already applied stay out, or a removed widget would come back
      const nextLayout = from >= 3 || mode.layout.some((w) => w.type === "streak-heatmap")
        ? mode.layout
        : [
            ...mode.layout,
            {
              id: `${mode.id}-streak`,
              type: "streak-heatmap" as const,
              size: "2x1" as const,
            },
          ];
      const shouldShowJapan =
        from < 3 &&
        (mode.id === "default" || mode.id === "chill") &&
        !mode.visibleTabs.includes("japan");
      const shouldShowCards =
        (mode.id === "default" || mode.id === "chill") &&
        !mode.visibleTabs.includes("cards");
      const nextTabs = [
        ...mode.visibleTabs,
        ...(shouldShowJapan ? ["japan" as const] : []),
        ...(shouldShowCards ? ["cards" as const] : []),
      ];
      return {
        ...mode,
        visibleTabs: nextTabs.includes("today")
          ? nextTabs
          : ["homescreen" as const, "today" as const, ...nextTabs.filter((t) => t !== "homescreen")],
        layout: nextLayout,
      };
    });
    await db.focusModes.bulkPut(updated);
    await db.settings.put({
      key: PREF_KEYS.layoutVersion,
      value: CURRENT_LAYOUT_SEED_VERSION,
      updatedAt: Date.now(),
    });
  }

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

export async function saveFocusMode(mode: FocusModeConfig): Promise<void> {
  await db.focusModes.put(mode);
}

export async function loadFocusModes(): Promise<FocusModeConfig[]> {
  const modes = await db.focusModes.toArray();
  const order: Record<string, number> = { default: 0, school: 1, chill: 2 };
  return modes.sort((a, b) => (order[a.id] ?? 99) - (order[b.id] ?? 99));
}

export async function loadActivityMap(): Promise<Record<string, number>> {
  const rows = await db.activityLog.toArray();
  const map: Record<string, number> = {};
  for (const row of rows) {
    map[row.date] = row.count;
  }
  return map;
}

export async function recordActivity(
  amount = 1,
  dateKey = getTodayDateKey(),
): Promise<number> {
  return db.transaction("rw", db.activityLog, async () => {
    const existing = await db.activityLog.get(dateKey);
    const nextCount = (existing?.count ?? 0) + amount;
    await db.activityLog.put({
      date: dateKey,
      count: nextCount,
      updatedAt: Date.now(),
    });
    return nextCount;
  });
}

export function dailyReflectionPageId(dateKey = getTodayDateKey()): string {
  return `daily-${dateKey}`;
}
