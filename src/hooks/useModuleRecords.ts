import { useCallback, useMemo } from "react";
import { getTodayDateKey } from "@/config/widgets";
import { usePersistedState } from "@/hooks/usePersistedState";
import { makeId } from "@/lib/id";
import { storage } from "@/lib/storage";
import { getStarterRecords, MODULE_SCHEMAS } from "@/lib/workspaceSeed";
import type { ModuleCollection, WorkspaceItem } from "@/types/records";

/** Plain-text preview of a note; decodes entities like `&amp;` as it goes. */
function stripHtml(html: string): string {
  const spaced = html.replace(/<\/(p|h[1-6]|li|blockquote|pre)>/g, "$& ");
  const text =
    new DOMParser().parseFromString(spaced, "text/html").body.textContent ?? "";
  return text.replace(/\s+/g, " ").trim().slice(0, 140);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

interface StoredModuleFile {
  version: 1;
  items: WorkspaceItem[];
  updatedAt: number;
}

function useCollection(collection: ModuleCollection) {
  return usePersistedState<StoredModuleFile>({
    fileName: MODULE_SCHEMAS[collection].fileName,
    createInitial: () => ({
      version: 1,
      items: getStarterRecords(collection).items,
      updatedAt: Date.now(),
    }),
    isValid: (stored) => stored.version === 1 && Array.isArray(stored.items),
    onSeed: async () => {
      const { notes } = getStarterRecords(collection);
      for (const [pageId, body] of Object.entries(notes)) {
        await storage.writeMarkdown(pageId, body);
      }
    },
  });
}

export function useModuleRecords(onLogActivity?: () => void) {
  const planner = useCollection("planner");
  const workouts = useCollection("workouts");
  const journal = useCollection("journal");

  const updatePlanner = planner.update;
  const updateWorkouts = workouts.update;
  const updateJournal = journal.update;

  const persistCollection = useCallback(
    (
      collection: ModuleCollection,
      updater: (prev: WorkspaceItem[]) => WorkspaceItem[],
    ) => {
      const update = {
        planner: updatePlanner,
        workouts: updateWorkouts,
        journal: updateJournal,
      }[collection];
      update((prev) => ({ ...prev, items: updater(prev.items) }));
    },
    [updatePlanner, updateWorkouts, updateJournal],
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
      // Items always use their own id as the page id
      storage.deleteMarkdown(id).catch((err) => {
        console.warn(`[workspace] Failed to delete note ${id}:`, err);
      });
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

  /** Saves a quick thought as a draft Journal entry. */
  const captureNote = useCallback(
    (text: string) => {
      const clean = text.trim();
      if (!clean) return;
      const firstLine = clean.split("\n")[0];
      const item = createItem("journal", {
        title: firstLine.length > 70 ? `${firstLine.slice(0, 70)}…` : firstLine,
        tag: "Ideas",
        status: "Draft",
        excerpt: clean.slice(0, 140),
      });
      void storage.writeMarkdown(item.pageId, `<p>${escapeHtml(clean)}</p>`);
    },
    [createItem],
  );

  const byCollection = useMemo<Record<ModuleCollection, WorkspaceItem[]>>(
    () => ({
      planner: planner.state.items,
      workouts: workouts.state.items,
      journal: journal.state.items,
    }),
    [planner.state.items, workouts.state.items, journal.state.items],
  );

  return {
    hydrated: planner.hydrated && workouts.hydrated && journal.hydrated,
    byCollection,
    captureNote,
    createItem,
    updateItem,
    cycleStatus,
    deleteItem,
    saveNoteContent,
  };
}
