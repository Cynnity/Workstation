import { useRef, useState } from "react";
import { X } from "lucide-react";
import { FIELD, LABEL } from "@/components/formStyles";
import { PicturePicker } from "@/components/trip/PicturePicker";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Flashcards } from "@/hooks/useFlashcards";
import { flashcardPictures, readFlashcardPicture } from "@/lib/flashcards";
import type { Picture } from "@/lib/pictures";
import type { Flashcard } from "@/types/flashcards";

export function CardDialog({
  flashcards,
  setId,
  card,
  picture,
  onClose,
}: {
  flashcards: Flashcards;
  setId: string;
  /** Null for a new one */
  card: Flashcard | null;
  picture?: string;
  onClose: () => void;
}) {
  const [term, setTerm] = useState(card?.term ?? "");
  const [definition, setDefinition] = useState(card?.definition ?? "");
  const [keepsPicture, setKeepsPicture] = useState(true);
  const [added, setAdded] = useState<Picture | null>(null);
  const [problem, setProblem] = useState("");
  const [savedCount, setSavedCount] = useState(0);
  const termRef = useRef<HTMLTextAreaElement>(null);
  const image = added?.image ?? (keepsPicture ? picture : undefined);
  const hasPicture = Boolean(added || (keepsPicture && card?.picture));
  const ready = Boolean(term.trim() && (definition.trim() || hasPicture));

  async function save(another: boolean) {
    if (!ready) return;
    const old = card?.picture;
    const kept = keepsPicture ? old : undefined;
    try {
      if (added) await flashcardPictures.save([added]);
    } catch {
      setProblem("Couldn’t save the picture. This device may be out of space.");
      return;
    }
    flashcards.saveCard(setId, { id: card?.id, term, definition, picture: added?.id ?? kept });
    if (old && (added || !kept)) void flashcardPictures.remove([old]);
    if (!another) return onClose();
    setTerm("");
    setDefinition("");
    setAdded(null);
    setProblem("");
    setSavedCount((n) => n + 1);
    termRef.current?.focus();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{card ? "Edit card" : "Add cards"}</DialogTitle>
          <DialogDescription className="text-ink-soft" role="status">
            {card
              ? "What you know about it is kept."
              : savedCount > 0
                ? `${savedCount} added. Close this when you’re done.`
                : "A term and what it means. A picture can take the place of the definition."}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void save(!card);
          }}
        >
          <label className="block">
            <span className={LABEL}>Term</span>
            <textarea ref={termRef} rows={2} value={term} onChange={(e) => setTerm(e.target.value)} placeholder="e.g. Mitochondrion" className={`${FIELD} resize-y`} />
          </label>
          <label className="block">
            <span className={LABEL}>Definition</span>
            <textarea rows={3} value={definition} onChange={(e) => setDefinition(e.target.value)} placeholder="e.g. Turns food into energy for the cell" className={`${FIELD} resize-y`} />
          </label>
          <div className="flex items-center gap-4">
            {image && (
              <div className="relative">
                <img src={image} alt="Picture on this card" className="h-20 w-20 rounded-lg object-cover" />
                <button
                  type="button"
                  onClick={() => {
                    setAdded(null);
                    setKeepsPicture(false);
                  }}
                  aria-label="Remove picture"
                  className="absolute -top-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full border border-line/[0.16] bg-canvas text-ink"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            <div>
              <PicturePicker
                label={image ? "Change picture" : "Add a picture"}
                room={1}
                read={readFlashcardPicture}
                onPick={([picked]) => setAdded(picked)}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-line/[0.12] px-3 text-[12px] font-medium text-ink hover:bg-line/[0.05]"
              />
            </div>
          </div>
          {problem && <p role="alert" className="text-[12px] text-danger">{problem}</p>}
          <div className="flex items-center gap-2 pt-1">
            {card && (
              <Button
                type="button"
                variant="ghost"
                className="text-danger"
                onClick={() => {
                  flashcards.removeCard(setId, card);
                  onClose();
                }}
              >
                Delete
              </Button>
            )}
            <Button type="button" variant="ghost" className="ml-auto" onClick={onClose}>
              {savedCount > 0 ? "Done" : "Cancel"}
            </Button>
            <Button variant="accent" type="submit" disabled={!ready}>
              {card ? "Save" : "Add card"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
