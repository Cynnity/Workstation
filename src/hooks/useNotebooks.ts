import { useMemo } from "react";
import { getTodayDateKey } from "@/config/widgets";
import { useUndo } from "@/components/ToastProvider";
import { usePersistedState } from "@/hooks/usePersistedState";
import { makeId } from "@/lib/id";
import { addPage, changePage, emptyNotebooks, listNotebooks, newTitle } from "@/lib/notebooks";
import { storage } from "@/lib/storage";
import type { HubClass } from "@/types/hub";
import type { Notebook, NotebookPage, NotebooksState, PageKind } from "@/types/notebooks";

/** The notebooks of your classes, in `data/notebooks.json`. */
export function useNotebooks(classes: HubClass[], onActivity?: () => void) {
  const { state, settled, update } = usePersistedState<NotebooksState>({
    fileName: "notebooks.json",
    createInitial: emptyNotebooks,
    isValid: (s) => s.version === 1 && Array.isArray(s.books) && Array.isArray(s.pages),
  });
  const undo = useUndo();
  const books = useMemo(() => listNotebooks(state, classes), [state, classes]);

  const actions = useMemo(
    () => ({
      add(book: Notebook, kind: PageKind, file?: Pick<NotebookPage, "title" | "pdf">): string {
        const id = makeId("page");
        update((prev) => addPage(prev, book, { id, kind, title: newTitle(kind, getTodayDateKey()), createdAt: Date.now(), ...file }));
        if (kind === "note") void storage.writeMarkdown(id, "");
        onActivity?.();
        return id;
      },
      change: (id: string, patch: Partial<Pick<NotebookPage, "title" | "excerpt">>) =>
        update((prev) => changePage(prev, id, patch)),
      remove(page: NotebookPage) {
        update((prev) => changePage(prev, page.id, { deletedAt: Date.now() }));
        undo(page.title, () => update((prev) => changePage(prev, page.id, { deletedAt: undefined })));
      },
      restore: (id: string) => update((prev) => changePage(prev, id, { deletedAt: undefined })),
    }),
    [update, undo, onActivity],
  );

  return { books, pages: state.pages, settled, ...actions };
}

export type Notebooks = ReturnType<typeof useNotebooks>;
