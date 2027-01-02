import { shortDate } from "@/lib/when";
import type { HubClass } from "@/types/hub";
import type { Notebook, NotebookPage, NotebooksState, PageKind } from "@/types/notebooks";

export const emptyNotebooks = (): NotebooksState => ({ version: 1, updatedAt: 0, books: [], pages: [] });

export const sketchFile = (pageId: string) => `sketch-${pageId}.json`;

const KIND_TITLE: Record<PageKind, string> = { note: "Notes", sketch: "Sketch", pdf: "PDF" };
export const newTitle = (kind: PageKind, today: string) => `${KIND_TITLE[kind]}, ${shortDate(today)}`;

export const previewOf = (text: string) => text.replace(/\s+/g, " ").trim().slice(0, 200);

export function addPage(
  state: NotebooksState,
  book: Notebook,
  page: Pick<NotebookPage, "id" | "kind" | "title" | "createdAt" | "pdf">,
): NotebooksState {
  const { id, name } = book;
  return {
    ...state,
    books: [...state.books.filter((b) => b.id !== id), { id, name }],
    pages: [...state.pages, { ...page, bookId: id }],
  };
}

export const changePage = (state: NotebooksState, id: string, patch: Partial<Omit<NotebookPage, "id">>): NotebooksState => ({
  ...state,
  pages: state.pages.map((p) => (p.id === id ? { ...p, ...patch } : p)),
});

export interface ListedNotebook extends Notebook {
  /** Its class isn't in My Hub any more */
  past: boolean;
  /** Newest first */
  pages: NotebookPage[];
  /** Last deleted first */
  deleted: NotebookPage[];
}

/** A notebook for every class, then those of classes that were removed but still have pages. */
export function listNotebooks(state: NotebooksState, classes: HubClass[]): ListedNotebook[] {
  const withPages = ({ id, name }: Notebook, past: boolean): ListedNotebook => {
    const all = state.pages.filter((p) => p.bookId === id);
    return {
      id,
      name,
      past,
      pages: all.filter((p) => !p.deletedAt).sort((a, b) => b.createdAt - a.createdAt),
      deleted: all.filter((p) => p.deletedAt).sort((a, b) => b.deletedAt! - a.deletedAt!),
    };
  };
  const current = new Set(classes.map((c) => c.id));
  return [
    ...classes.map((c) => withPages(c, false)),
    ...state.books.filter((b) => !current.has(b.id)).map((b) => withPages(b, true)).filter((b) => b.pages.length > 0),
  ];
}
