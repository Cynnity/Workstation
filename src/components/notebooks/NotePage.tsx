import { useMemo } from "react";
import { ArrowLeft, Trash2 } from "lucide-react";
import { ROUND_BUTTON } from "@/components/flashcards/parts";
import { NoteEditor } from "@/components/NoteEditor";
import type { Notebooks } from "@/hooks/useNotebooks";
import { useNoteEditor } from "@/hooks/useNoteEditor";
import { previewOf } from "@/lib/notebooks";
import { storage } from "@/lib/storage";
import type { NotebookPage } from "@/types/notebooks";

const STATUS = { idle: "", saving: "Saving…", saved: "Saved", error: "Not saved" };

export function NotePage({
  notebooks,
  page,
  className,
  onBack,
}: {
  notebooks: Notebooks;
  page: NotebookPage;
  /** The class it belongs to */
  className: string;
  onBack: () => void;
}) {
  const target = useMemo(() => ({ id: page.id, pageId: page.id }), [page.id]);
  const { editor, savedState } = useNoteEditor(target, async ({ id }, markdown, plainText) => {
    await storage.writeMarkdown(id, markdown);
    notebooks.change(id, { excerpt: previewOf(plainText) });
  });

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex items-center gap-1">
        <button type="button" onClick={onBack} aria-label={`Back to ${className}`} className={`${ROUND_BUTTON} -ml-2`}>
          <ArrowLeft className="h-5 w-5" />
        </button>
        <p className="min-w-0 flex-1 truncate text-[13px] text-ink-soft">{className}</p>
        <span role="status" className={`text-[12px] ${savedState === "error" ? "text-danger" : "text-ink-muted"}`}>{STATUS[savedState]}</span>
        <button
          type="button"
          onClick={() => {
            notebooks.remove(page);
            onBack();
          }}
          aria-label="Delete page"
          title="Delete page"
          className={`${ROUND_BUTTON} hover:text-danger`}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
      <input
        type="text"
        value={page.title}
        onChange={(e) => notebooks.change(page.id, { title: e.target.value })}
        aria-label="Title"
        placeholder="Untitled"
        className="mt-1 w-full bg-transparent text-2xl font-semibold tracking-tight text-ink placeholder:text-ink-muted focus:outline-none"
      />
      <NoteEditor editor={editor} className="mt-3" />
    </div>
  );
}
