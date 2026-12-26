import { useCallback, useEffect, useState } from "react";
import { getTodayDateKey } from "@/config/widgets";
import { storage } from "@/lib/storage";
import { getStarterRecords, MODULE_SCHEMAS } from "@/lib/workspaceSeed";
import type { ModuleCollection, WorkspaceItem } from "@/types/records";

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 140);
}

interface StoredModuleFile {
  version: 1;
  items: WorkspaceItem[];
  updatedAt: number;
}

export function useModuleRecords(onLogActivity?: () => void) {
  const [byCollection, setByCollection] = useState<
    Record<ModuleCollection, WorkspaceItem[]>
  >(() => ({
    planner: getStarterRecords("planner").items,
    workouts: getStarterRecords("workouts").items,
    journal: getStarterRecords("journal").items,
  }));
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      const collections: ModuleCollection[] = ["planner", "workouts", "journal"];
      const next: Record<ModuleCollection, WorkspaceItem[]> = {
        planner: [],
        workouts: [],
        journal: [],
      };

      for (const collection of collections) {
        const schema = MODULE_SCHEMAS[collection];
        try {
          const saved = await storage.readJson<StoredModuleFile>(schema.fileName);
          if (saved && saved.version === 1 && Array.isArray(saved.items)) {
            next[collection] = saved.items;
          } else {
            const starter = getStarterRecords(collection);
            next[collection] = starter.items;
            await storage.writeJson<StoredModuleFile>(schema.fileName, {
              version: 1,
              items: starter.items,
              updatedAt: Date.now(),
            });
            for (const [pageId, body] of Object.entries(starter.notes)) {
              await storage.writeMarkdown(pageId, body);
            }
          }
        } catch (err) {
          console.warn(`[workspace] Failed to hydrate ${schema.fileName}:`, err);
          next[collection] = getStarterRecords(collection).items;
        }
      }

      if (!cancelled) {
        setByCollection(next);
        setHydrated(true);
      }
    }

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  const persistCollection = useCallback(
    (
      collection: ModuleCollection,
      updater: (prev: WorkspaceItem[]) => WorkspaceItem[],
    ) => {
      setByCollection((prev) => {
        const updated = updater(prev[collection]);
        const schema = MODULE_SCHEMAS[collection];
        void storage.writeJson<StoredModuleFile>(schema.fileName, {
          version: 1,
          items: updated,
          updatedAt: Date.now(),
        });
        return {
          ...prev,
          [collection]: updated,
        };
      });
    },
    [],
  );

  const createItem = useCallback(
    (
      collection: ModuleCollection,
      overrides?: Partial<Omit<WorkspaceItem, "id" | "collection" | "pageId">>,
    ): WorkspaceItem => {
      const schema = MODULE_SCHEMAS[collection];
      const id = makeId(collection.slice(0, 3));
      const item: WorkspaceItem = {
        id,
        collection,
        title: overrides?.title ?? `Untitled ${schema.singular}`,
        date: overrides?.date ?? getTodayDateKey(),
        status: overrides?.status ?? schema.defaultStatus,
        tag: overrides?.tag ?? schema.tags[0],
        metric: overrides?.metric ?? "",
        excerpt: overrides?.excerpt ?? "",
        pageId: id,
        updatedAt: Date.now(),
      };
      persistCollection(collection, (list) => [item, ...list]);
      void storage.writeMarkdown(id, "<p></p>");
      onLogActivity?.();
      return item;
    },
    [persistCollection, onLogActivity],
  );

  const updateItem = useCallback(
    (
      collection: ModuleCollection,
      id: string,
      patch: Partial<Omit<WorkspaceItem, "id" | "collection" | "pageId">>,
    ) => {
      persistCollection(collection, (list) =>
        list.map((item) =>
          item.id === id ? { ...item, ...patch, updatedAt: Date.now() } : item,
        ),
      );
    },
    [persistCollection],
  );

  const cycleStatus = useCallback(
    (collection: ModuleCollection, id: string) => {
      const statuses = MODULE_SCHEMAS[collection].statuses;
      persistCollection(collection, (list) =>
        list.map((item) => {
          if (item.id !== id) return item;
          const idx = statuses.indexOf(item.status);
          const nextStatus = statuses[(idx + 1) % statuses.length];
          return { ...item, status: nextStatus, updatedAt: Date.now() };
        }),
      );
      onLogActivity?.();
    },
    [persistCollection, onLogActivity],
  );

  const deleteItem = useCallback(
    (collection: ModuleCollection, id: string) => {
      persistCollection(collection, (list) =>
        list.filter((item) => item.id !== id),
      );
    },
    [persistCollection],
  );

  const saveNoteContent = useCallback(
    async (collection: ModuleCollection, item: WorkspaceItem, html: string) => {
      await storage.writeMarkdown(item.pageId, html);
      const excerpt = stripHtml(html);
      if (excerpt !== item.excerpt) {
        updateItem(collection, item.id, { excerpt });
      }
    },
    [updateItem],
  );

  return {
    hydrated,
    byCollection,
    createItem,
    updateItem,
    cycleStatus,
    deleteItem,
    saveNoteContent,
  };
}
