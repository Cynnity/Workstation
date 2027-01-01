import { useCallback, useMemo } from "react";
import { getTodayDateKey } from "@/config/widgets";
import { useUndo } from "@/components/ToastProvider";
import { usePersistedState } from "@/hooks/usePersistedState";
import { mergeDueItems, type DueItem } from "@/lib/canvasImport";
import { useTimeZone, withLocalWhen } from "@/lib/dueTime";
import { fileField } from "@/lib/fileText";
import { makeId } from "@/lib/id";
import { plainTextToMarkdown } from "@/lib/plainText";
import { patchTask, resetChecklist } from "@/lib/recurrence";
import { removeById } from "@/lib/removeById";
import { storage } from "@/lib/storage";
import { getStarterRecords, MODULE_SCHEMAS } from "@/lib/workspaceSeed";
import type { ModuleCollection, WorkspaceItem } from "@/types/records";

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
        await storage.markAsStarter(`pages/${pageId}.md`, body);
        await storage.writeMarkdown(pageId, body);
      }
    },
  });
}

export function useModuleRecords(onLogActivity?: () => void) {
  const planner = useCollection("planner");
  const workouts = useCollection("workouts");
  const journal = useCollection("journal");

  const undo = useUndo();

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

  const zone = useTimeZone();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the zone changes what "local" means
  const plannerItems = useMemo(() => planner.state.items.map(withLocalWhen), [planner.state.items, zone]);
  const byCollection = useMemo<Record<ModuleCollection, WorkspaceItem[]>>(
    () => ({
      planner: plannerItems,
      workouts: workouts.state.items,
      journal: journal.state.items,
    }),
    [plannerItems, workouts.state.items, journal.state.items],
  );

  const createItem = useCallback(
    (
      collection: ModuleCollection,
      overrides?: Partial<Omit<WorkspaceItem, "id" | "collection" | "pageId">>,
    ): WorkspaceItem => {
      const schema = MODULE_SCHEMAS[collection];
      const id = makeId(collection.slice(0, 3));
      const item: WorkspaceItem = {
        ...overrides,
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
      void storage.writeMarkdown(id, "");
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
      persistCollection(collection, (list) => {
        const change = patchTask(list, id, patch, getTodayDateKey());
        const { created, withdrawnId } = change;
        if (created) {
          void storage
            .readMarkdown(id)
            .then((note) =>
              storage.writeMarkdown(created.pageId, resetChecklist(note ?? "")),
            );
        }
        if (withdrawnId) void storage.deleteMarkdown(withdrawnId);
        return change.items;
      });
    },
    [persistCollection],
  );

  const cycleStatus = useCallback(
    (collection: ModuleCollection, id: string) => {
      const statuses = MODULE_SCHEMAS[collection].statuses;
      const item = byCollection[collection].find((i) => i.id === id);
      if (!item) return;
      const idx = statuses.indexOf(item.status);
      updateItem(collection, id, {
        status: statuses[(idx + 1) % statuses.length],
      });
      onLogActivity?.();
    },
    [byCollection, updateItem, onLogActivity],
  );

  const deleteItem = useCallback(
    (collection: ModuleCollection, id: string) => {
      persistCollection(collection, (list) => {
        const { rest, removed, restore } = removeById(list, id);
        if (removed) {
          // Items always use their own id as the page id
          const note = storage.readMarkdown(id);
          const deleted = note.then(() => storage.deleteMarkdown(id));
          deleted.catch((err) => {
            console.warn(`[workspace] Failed to delete note ${id}:`, err);
          });
          undo(removed.title, () => {
            persistCollection(collection, restore);
            void deleted
              .catch(() => {})
              .then(async () => storage.writeMarkdown(id, (await note) ?? ""));
          });
        }
        return rest;
      });
    },
    [persistCollection, undo],
  );

  const saveNoteContent = useCallback(
    async (
      collection: ModuleCollection,
      item: WorkspaceItem,
      markdown: string,
      plainText: string,
    ) => {
      await storage.writeMarkdown(item.pageId, markdown);
      const excerpt = plainText.replace(/\s+/g, " ").trim().slice(0, 140);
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
      if (!clean) return null;
      const firstLine = clean.split("\n")[0];
      const item = createItem("journal", {
        title: firstLine.length > 70 ? `${firstLine.slice(0, 70)}…` : firstLine,
        tag: "Ideas",
        status: "Draft",
        excerpt: clean.slice(0, 140),
      });
      void storage.writeMarkdown(item.pageId, plainTextToMarkdown(clean));
      return item;
    },
    [createItem],
  );

  /** Files a new task under the tag last used for the same words. */
  const guessTag = useCallback(
    (title: string) => {
      const words = (text: string) =>
        text.toLowerCase().split(/[^\p{L}]+/u).filter((w) => w.length > 3);
      const wanted = new Set(words(title));
      const match = planner.state.items.find((i) =>
        words(i.title).some((w) => wanted.has(w)),
      );
      return match?.tag ?? "Personal";
    },
    [planner.state.items],
  );

  /** Adds or updates the assignments of a Canvas calendar file. */
  const importDueItems = useCallback(
    (due: DueItem[]) => {
      const run = (list: WorkspaceItem[]) => mergeDueItems(list, due, getTodayDateKey());
      const { added, changed } = run(planner.state.items);
      if (added + changed > 0) persistCollection("planner", (list) => run(list).tasks);
      return { added, changed };
    },
    [planner.state.items, persistCollection],
  );

  /** Adds the to-dos of an imported trip. Returns how to take them back out. */
  const importTripTasks = useCallback(
    (tasks: DueItem[]) => {
      const known = new Set(planner.state.items.map((i) => i.id));
      persistCollection(
        "planner",
        (list) =>
          mergeDueItems(list, tasks, getTodayDateKey(), Date.now(), { tag: "Travel", past: true }).tasks,
      );
      const added = tasks.filter((t) => !known.has(t.id));
      for (const t of added) void storage.writeMarkdown(t.id, t.details);
      // To-dos that were there already get the new details below their own notes.
      const before = new Map<string, string>();
      const refreshed = Promise.all(
        tasks
          .filter((t) => known.has(t.id) && t.details)
          .map(async (t) => {
            const note = (await storage.readMarkdown(t.id)) ?? "";
            // An exported trip file has the whole note on one line
            if (note.includes(t.details) || fileField(note).includes(t.details)) return;
            before.set(t.id, note);
            await storage.writeMarkdown(t.id, [note.trim(), t.details].filter(Boolean).join("\n\n"));
          }),
      ).catch((error) => console.error("Couldn't update the to-do details", error));
      return () => {
        void refreshed.then(() => {
          for (const [id, note] of before) void storage.writeMarkdown(id, note);
        });
        const ids = new Set(added.map((t) => t.id));
        persistCollection("planner", (list) => list.filter((i) => !ids.has(i.id)));
        for (const id of ids) void storage.deleteMarkdown(id);
      };
    },
    [planner.state.items, persistCollection],
  );

  return {
    importDueItems,
    importTripTasks,
    guessTag,
    settled: planner.settled && workouts.settled && journal.settled,
    byCollection,
    captureNote,
    createItem,
    updateItem,
    cycleStatus,
    deleteItem,
    saveNoteContent,
  };
}
