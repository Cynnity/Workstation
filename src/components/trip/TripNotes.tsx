import { useState } from "react";
import { NotebookPen, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FIELD } from "./formStyles";

/** Rules and ideas for the trip: headings, with "- " lines below them. */
export function TripNotes({ notes, onSave }: { notes: string; onSave: (notes: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);

  if (draft === null && !notes) {
    return (
      <button
        type="button"
        onClick={() => setDraft("")}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[12px] font-medium text-ink-soft hover:bg-line/[0.06] hover:text-ink"
      >
        <NotebookPen className="h-3.5 w-3.5" />
        Add trip notes
      </button>
    );
  }

  return (
    <section aria-label="Trip notes" className="rounded-2xl border border-line/[0.08] bg-card p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[14px] font-semibold text-ink">Trip notes</h2>
        {draft === null && (
          <button
            type="button"
            aria-label="Edit trip notes"
            onClick={() => setDraft(notes)}
            className="-my-2 -mr-2 flex h-10 w-10 items-center justify-center rounded-lg text-ink-soft hover:bg-line/[0.06] hover:text-ink"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {draft === null ? (
        <div className="mt-1 text-[13px] leading-relaxed select-text">
          {notes.split("\n").map((line, i) =>
            line.startsWith("- ") ? (
              <p key={i} className="relative pl-3.5 text-ink-soft before:absolute before:left-0 before:content-['•']">
                {line.slice(2)}
              </p>
            ) : (
              line.trim() && (
                <h3 key={i} className="mt-3 font-medium text-ink first:mt-0">
                  {line}
                </h3>
              )
            ),
          )}
        </div>
      ) : (
        <form
          className="mt-2 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            onSave(draft);
            setDraft(null);
          }}
        >
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={10}
            autoFocus
            aria-label="Trip notes"
            placeholder={"Ideas\n- Observation deck at sunset"}
            className={FIELD}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setDraft(null)}>
              Cancel
            </Button>
            <Button type="submit" className="border-transparent bg-[var(--ws-accent)] text-on-accent hover:opacity-90">
              Save
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
