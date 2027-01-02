import { useState } from "react";
import { Brain, StickyNote, Trash2 } from "lucide-react";
import { FIELD, LABEL } from "@/components/formStyles";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Flashcards } from "@/hooks/useFlashcards";
import { cardFrom, inOrder } from "@/lib/pdfNotes";
import type { Highlight, HighlightColor } from "@/types/notebooks";
import { MARKER } from "./PdfSheet";

export const COLORS: { color: HighlightColor; label: string }[] = [
  { color: "yellow", label: "Yellow" },
  { color: "green", label: "Green" },
  { color: "blue", label: "Blue" },
  { color: "pink", label: "Pink" },
];

const cardId = (highlight: Highlight) => `card-${highlight.id}`;
const setWith = (flashcards: Flashcards, highlight: Highlight) =>
  flashcards.sets.find((s) => s.cards.some((c) => c.id === cardId(highlight)));

const Quote = ({ highlight }: { highlight: Highlight }) => (
  <blockquote className="line-clamp-6 border-l-4 pl-3 text-[13.5px] leading-relaxed text-ink" style={{ borderColor: MARKER[highlight.color] }}>
    {highlight.text}
  </blockquote>
);

/** One highlight, or a note about a whole page. */
export function HighlightDialog({
  highlight,
  isNew,
  flashcards,
  onSave,
  onCard,
  onDelete,
  onClose,
}: {
  highlight: Highlight;
  /** A note that isn't saved yet */
  isNew: boolean;
  flashcards: Flashcards;
  onSave: (highlight: Highlight) => void;
  onCard: (highlight: Highlight) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const [note, setNote] = useState(highlight.note ?? "");
  const [color, setColor] = useState(highlight.color);
  const edited: Highlight = { ...highlight, color, note: note.trim() || undefined };
  const empty = !highlight.area && !note.trim();
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{highlight.area ? "Highlight" : "Note"}</DialogTitle>
          <DialogDescription className="text-ink-soft">Page {highlight.page}</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (empty) return;
            onSave(edited);
            onClose();
          }}
        >
          {highlight.area && <Quote highlight={edited} />}
          <label className="block">
            <span className={LABEL}>{highlight.area ? "Note" : "What you want to remember"}</span>
            <textarea rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} className={FIELD} />
          </label>
          <div role="group" aria-label="Color" className="flex gap-1">
            {COLORS.map((c) => (
              <button
                key={c.color}
                type="button"
                aria-label={c.label}
                aria-pressed={color === c.color}
                onClick={() => setColor(c.color)}
                className="flex h-11 w-11 items-center justify-center rounded-full"
              >
                <span
                  className={`h-7 w-7 rounded-full ${color === c.color ? "ring-2 ring-[var(--ws-accent)] ring-offset-2 ring-offset-sidebar" : ""}`}
                  style={{ backgroundColor: MARKER[c.color] }}
                />
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" variant="accent" disabled={empty}>Save</Button>
            {highlight.area && (
              <Button type="button" variant="outline" onClick={() => onCard(edited)}>
                <Brain /> {setWith(flashcards, highlight) ? "Edit flashcard" : "Make flashcard"}
              </Button>
            )}
            {!isNew && (
              <Button
                type="button"
                variant="ghost"
                onClick={onDelete}
                className="ml-auto text-ink-soft hover:text-danger"
                aria-label={highlight.area ? "Remove highlight" : "Delete note"}
              >
                <Trash2 /> {highlight.area ? "Remove" : "Delete"}
              </Button>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Everything that was highlighted or noted, also without the PDF on this device. */
export function HighlightList({
  highlights,
  onOpen,
  onClose,
}: {
  highlights: Highlight[];
  onOpen: (highlight: Highlight) => void;
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Highlights and notes</DialogTitle>
          <DialogDescription className="text-ink-soft">
            {highlights.length === 0 ? "Select words in the PDF to highlight them, or add a note to a page." : "Tap one to go to its page."}
          </DialogDescription>
        </DialogHeader>
        <ul className="space-y-1">
          {inOrder(highlights).map((h) => (
            <li key={h.id}>
              <button type="button" onClick={() => onOpen(h)} className="flex w-full gap-3 rounded-lg px-2 py-2.5 text-left hover:bg-line/[0.05]">
                <span aria-hidden className="w-1 shrink-0 rounded-full" style={{ backgroundColor: MARKER[h.color] }} />
                <span className="min-w-0 flex-1">
                  {h.text && <span className="line-clamp-3 text-[13.5px] leading-relaxed text-ink">{h.text}</span>}
                  {h.note && (
                    <span className="mt-0.5 flex gap-1.5 text-[13px] leading-relaxed text-ink-soft">
                      <StickyNote aria-hidden className="mt-1 h-3.5 w-3.5 shrink-0" />
                      <span className="min-w-0 break-words whitespace-pre-line">{h.note}</span>
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-[12px] text-ink-muted tabular-nums">Page {h.page}</span>
              </button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

const NEW_SET = "new";

/** Makes a flashcard of a highlight, or changes the one that was made before. */
export function CardFromHighlight({
  highlight,
  flashcards,
  classId,
  className,
  onDone,
  onClose,
}: {
  highlight: Highlight;
  flashcards: Flashcards;
  classId: string;
  className: string;
  onDone: (setTitle: string) => void;
  onClose: () => void;
}) {
  const current = setWith(flashcards, highlight);
  const old = current?.cards.find((c) => c.id === cardId(highlight));
  const folder = flashcards.folders.find((f) => f.classId === classId);
  const ofClass = flashcards.sets.filter((s) => folder && s.folderId === folder.id);
  const start = old ?? cardFrom(highlight.text);
  const [term, setTerm] = useState(start.term);
  const [definition, setDefinition] = useState(start.definition);
  const [setId, setSetId] = useState(current?.id ?? ofClass[ofClass.length - 1]?.id ?? NEW_SET);
  const [title, setTitle] = useState(className);
  const ready = term.trim() && definition.trim() && (setId !== NEW_SET || title.trim());

  function save() {
    const id = setId === NEW_SET ? flashcards.createSet({ title: title.trim(), folderId: folder?.id }) : setId;
    flashcards.putCard(id, { id: cardId(highlight), term, definition });
    onDone(flashcards.sets.find((s) => s.id === id)?.title ?? title.trim());
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{old ? "Edit flashcard" : "Make flashcard"}</DialogTitle>
          <DialogDescription className="text-ink-soft">From page {highlight.page}</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (ready) save();
          }}
        >
          <label className="block">
            <span className={LABEL}>Term or question</span>
            <textarea rows={2} required value={term} onChange={(e) => setTerm(e.target.value)} className={FIELD} />
          </label>
          <label className="block">
            <span className={LABEL}>Definition or answer</span>
            <textarea rows={4} required value={definition} onChange={(e) => setDefinition(e.target.value)} className={FIELD} />
          </label>
          {!old && (
            <label className="block">
              <span className={LABEL}>Set</span>
              <select value={setId} onChange={(e) => setSetId(e.target.value)} className={FIELD}>
                <option value={NEW_SET}>New set</option>
                {[...ofClass, ...flashcards.sets.filter((s) => !ofClass.includes(s))].map((s) => (
                  <option key={s.id} value={s.id}>{s.title}</option>
                ))}
              </select>
            </label>
          )}
          {!old && setId === NEW_SET && (
            <label className="block">
              <span className={LABEL}>Name of the set</span>
              <input type="text" required maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} className={FIELD} />
            </label>
          )}
          <Button type="submit" variant="accent" disabled={!ready}>{old ? "Save" : "Add flashcard"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
