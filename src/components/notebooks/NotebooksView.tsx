import { useEffect, useState } from "react";
import { ArrowLeft, NotebookPen, PenLine, RotateCcw, StickyNote, Trash2 } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { count, ROUND_BUTTON } from "@/components/flashcards/parts";
import { SectionPage } from "@/components/SectionPage";
import { Button } from "@/components/ui/button";
import type { Notebooks } from "@/hooks/useNotebooks";
import type { ListedNotebook } from "@/lib/notebooks";
import { dateAndTime, shortDate } from "@/lib/when";
import type { NotebookPage, PageKind } from "@/types/notebooks";
import { NotePage } from "./NotePage";
import { SketchEditor } from "./SketchEditor";
import { SketchPreview } from "./SketchPreview";

export function NotebooksView({
  notebooks,
  onOpenHub,
  openRequest,
  onOpenHandled,
}: {
  notebooks: Notebooks;
  onOpenHub: () => void;
  /** A page, or a class */
  openRequest: string | null;
  onOpenHandled: () => void;
}) {
  const { books } = notebooks;
  const [bookId, setBookId] = useState<string | null>(null);
  const [pageId, setPageId] = useState<string | null>(null);

  useEffect(() => {
    if (!openRequest) return;
    const book = books.find((b) => b.id === openRequest || b.pages.some((p) => p.id === openRequest));
    setBookId(book?.id ?? null);
    setPageId(book && book.id !== openRequest ? openRequest : null);
    onOpenHandled();
  }, [openRequest, books, onOpenHandled]);

  // Either may have been deleted on another device
  const book = books.find((b) => b.id === bookId);
  const page = book?.pages.find((p) => p.id === pageId);
  const screen = `${book?.id}-${page?.kind === "note" ? page.id : ""}`;
  useEffect(() => {
    document.querySelector("main")?.scrollTo({ top: 0 });
  }, [screen]);

  if (book && page?.kind === "note") {
    return (
      <SectionPage key={page.id}>
        <NotePage key={page.id} notebooks={notebooks} page={page} className={book.name} onBack={() => setPageId(null)} />
      </SectionPage>
    );
  }
  if (book) {
    return (
      <SectionPage key={book.id}>
        <BookPage notebooks={notebooks} book={book} hidden={Boolean(page)} onOpen={setPageId} onBack={() => setBookId(null)} />
        {page && (
          <SketchEditor
            key={page.id}
            page={page}
            className={book.name}
            onRename={(title) => notebooks.change(page.id, { title })}
            onClose={() => setPageId(null)}
          />
        )}
      </SectionPage>
    );
  }
  return (
    <SectionPage key="books">
      {books.length === 0 ? (
        <section className="rounded-2xl border border-line/[0.08] bg-card">
          <EmptyState icon={NotebookPen} title="A notebook for every class" hint="Add your classes in My Hub first. Each one gets a notebook here for notes and sketches.">
            <Button variant="accent" onClick={onOpenHub}>Open My Hub</Button>
          </EmptyState>
        </section>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {books.map((b) => (
            <li key={b.id}>
              <button
                type="button"
                onClick={() => setBookId(b.id)}
                className="flex h-full min-h-24 w-full overflow-hidden rounded-xl border border-line/[0.08] bg-card text-left hover:border-line/[0.18]"
              >
                <span aria-hidden className={`w-2 shrink-0 ${b.past ? "bg-line/[0.15]" : "bg-[var(--ws-accent)]"}`} />
                <span className="flex min-w-0 flex-1 flex-col justify-between gap-2 px-4 py-3">
                  <span className="line-clamp-2 text-[15px] font-medium break-words text-ink">{b.name}</span>
                  <span className="text-[12px] text-ink-soft">
                    {b.pages.length === 0 ? "No pages yet" : `${count(b.pages.length, "page")}, last on ${shortDate(b.pages[0].createdAt)}`}
                    {b.past && ". No longer in My Hub"}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </SectionPage>
  );
}

function BookPage({
  notebooks,
  book,
  hidden,
  onOpen,
  onBack,
}: {
  notebooks: Notebooks;
  book: ListedNotebook;
  /** A sketch is open on top. Its preview is made again afterwards. */
  hidden: boolean;
  onOpen: (pageId: string) => void;
  onBack: () => void;
}) {
  const add = (kind: PageKind) => onOpen(notebooks.add(book, kind));
  const buttons = (
    <>
      <Button variant="accent" onClick={() => add("note")}><StickyNote /> New note</Button>
      <Button variant="outline" onClick={() => add("sketch")}><PenLine /> New sketch</Button>
    </>
  );
  return (
    <>
      <div className="flex items-center gap-1">
        <button type="button" onClick={onBack} aria-label="Back to all notebooks" className={`${ROUND_BUTTON} -ml-2`}>
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <h2 className="text-[18px] leading-snug font-semibold tracking-tight break-words text-ink">{book.name}</h2>
          {book.pages.length > 0 && <p className="text-[12.5px] text-ink-soft">{count(book.pages.length, "page")}</p>}
        </div>
      </div>

      {book.pages.length === 0 ? (
        <section className="rounded-2xl border border-line/[0.08] bg-card">
          <EmptyState icon={NotebookPen} title="No pages yet" hint="Type notes, or draw with your finger, a mouse or an Apple Pencil.">{buttons}</EmptyState>
        </section>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">{buttons}</div>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {book.pages.map((page) => (
              <PageCard key={page.id} page={page} blank={hidden} onOpen={() => onOpen(page.id)} onDelete={() => notebooks.remove(page)} />
            ))}
          </ul>
        </>
      )}

      {book.deleted.length > 0 && (
        <details>
          <summary className="cursor-pointer py-1 text-[12.5px] font-medium text-ink-soft hover:text-ink">
            Deleted pages ({book.deleted.length})
          </summary>
          <ul className="mt-1">
            {book.deleted.map((page) => (
              <li key={page.id} className="flex min-h-11 items-center justify-between gap-3">
                <span className="min-w-0 truncate text-[13px] text-ink-soft">{page.title || "Untitled"}</span>
                <Button size="sm" variant="outline" onClick={() => notebooks.restore(page.id)} aria-label={`Put back ${page.title || "Untitled"}`}>
                  <RotateCcw /> Put back
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

function PageCard({ page, blank, onOpen, onDelete }: { page: NotebookPage; blank: boolean; onOpen: () => void; onDelete: () => void }) {
  const title = page.title || "Untitled";
  return (
    <li className="group relative">
      <button
        type="button"
        onClick={onOpen}
        className="flex h-full w-full flex-col overflow-hidden rounded-xl border border-line/[0.08] bg-card text-left hover:border-line/[0.18]"
      >
        <span className="block h-28 w-full border-b border-line/[0.06] bg-canvas/60">
          {page.kind === "sketch" ? (
            !blank && <SketchPreview pageId={page.id} className="h-full w-full" />
          ) : (
            <span className="line-clamp-5 px-4 pt-3 text-[12.5px] leading-relaxed text-ink-soft">{page.excerpt || "Empty"}</span>
          )}
        </span>
        <span className="block w-full px-4 py-3 pr-12">
          <span className="block truncate text-[14px] font-medium text-ink">{title}</span>
          <span className="block text-[12px] text-ink-muted">{dateAndTime(page.createdAt)}</span>
        </span>
      </button>
      <button type="button" onClick={onDelete} aria-label={`Delete ${title}`} title="Delete" className={`${ROUND_BUTTON} absolute right-2 bottom-2.5 hover:text-danger`}>
        <Trash2 className="h-4 w-4" />
      </button>
    </li>
  );
}
