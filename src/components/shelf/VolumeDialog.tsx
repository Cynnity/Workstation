import { useState } from "react";
import { DialogButtons, ToggleChip } from "@/components/flashcards/parts";
import { FIELD, LABEL } from "@/components/formStyles";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Shelf } from "@/hooks/useShelf";
import { languageName } from "@/lib/shelf";
import type { MangaVolume } from "@/types/shelf";
import { PriceField, priceText, readPrice } from "./fields";

/** What you noted about one volume, or about each copy of it. */
export function VolumeDialog({ title, copies, shelf, onClose }: { title: string; copies: MangaVolume[]; shelf: Shelf; onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const copy = copies[Math.min(index, copies.length - 1)];
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="break-words">
            {title} {copy.number}
          </DialogTitle>
          <DialogDescription>{languageName(copy.language)}. Fill in what you want to remember.</DialogDescription>
        </DialogHeader>
        {copies.length > 1 && (
          <div role="group" aria-label="Which copy" className="flex flex-wrap gap-1.5">
            {copies.map((c, i) => (
              <ToggleChip key={c.id} pressed={c === copy} onClick={() => setIndex(i)}>
                Copy {i + 1}
              </ToggleChip>
            ))}
          </div>
        )}
        <CopyForm key={copy.id} copy={copy} shelf={shelf} onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
}

function CopyForm({ copy, shelf, onClose }: { copy: MangaVolume; shelf: Shelf; onClose: () => void }) {
  const [price, setPrice] = useState(() => priceText(copy.paid, copy.language === "ja" ? "JPY" : "USD"));
  const [boughtOn, setBoughtOn] = useState(copy.boughtOn ?? "");
  const [notes, setNotes] = useState(copy.notes ?? "");
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        shelf.saveVolume(copy.id, { paid: readPrice(price), boughtOn: boughtOn || undefined, notes: notes.trim() || undefined });
        onClose();
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <PriceField label="Price" value={price} onChange={setPrice} />
        <label>
          <span className={LABEL}>Bought on</span>
          <input type="date" value={boughtOn} onChange={(e) => setBoughtOn(e.target.value)} className={FIELD} />
        </label>
      </div>
      <label className="block">
        <span className={LABEL}>Notes</span>
        <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={`${FIELD} resize-y`} />
      </label>
      {copy.isbn && <p className="text-[12px] text-ink-soft">Barcode {copy.isbn}</p>}
      <DialogButtons
        save="Save"
        onCancel={onClose}
        onDelete={() => {
          onClose();
          shelf.removeVolume(copy.id);
        }}
      />
    </form>
  );
}
