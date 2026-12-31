import { useState } from "react";
import { Trash2, X } from "lucide-react";
import { FIELD, LABEL } from "@/components/formStyles";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Shopping } from "@/hooks/useShopping";
import type { Picture } from "@/lib/pictures";
import { readShoppingPhoto, shoppingPhotos } from "@/lib/shopping";
import type { ShoppingItem } from "@/types/shopping";
import { PicturePicker } from "./PicturePicker";

export function ShoppingItemDialog({
  item,
  photo,
  startStore,
  stores,
  onSave,
  onDelete,
  onClose,
}: {
  /** Null for a new one */
  item: ShoppingItem | null;
  photo?: string;
  startStore: string;
  /** Offered while typing */
  stores: string[];
  onSave: Shopping["save"];
  onDelete: Shopping["remove"];
  onClose: () => void;
}) {
  const [name, setName] = useState(item?.name ?? "");
  const [price, setPrice] = useState(item?.priceJpy === undefined ? "" : String(item.priceJpy));
  const [quantity, setQuantity] = useState(String(item?.quantity ?? 1));
  const [store, setStore] = useState(item?.store ?? startStore);
  const [notes, setNotes] = useState(item?.notes ?? "");
  const [keepsPhoto, setKeepsPhoto] = useState(true);
  const [added, setAdded] = useState<Picture | null>(null);
  const [problem, setProblem] = useState("");
  const image = added?.image ?? (keepsPhoto ? photo : undefined);

  async function save() {
    const old = item?.photo;
    const kept = keepsPhoto ? old : undefined;
    if (added) await shoppingPhotos.save([added]);
    onSave({
      id: item?.id,
      name: name.trim(),
      priceJpy: price === "" ? undefined : Math.round(Number(price)),
      store: store.trim(),
      quantity: Math.max(1, Math.round(Number(quantity)) || 1),
      notes: notes.trim() || undefined,
      photo: added?.id ?? kept,
    });
    if (old && (added || !kept)) void shoppingPhotos.remove([old]);
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{item ? "Edit item" : "Add an item"}</DialogTitle>
          <DialogDescription className="text-ink-soft">Only the name is needed. You can add the rest later.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            save().catch(() => setProblem("Couldn't save. This device may be out of space."));
          }}
        >
          <label className="block">
            <span className={LABEL}>Name</span>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Miku figure" className={FIELD} />
          </label>
          <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
            <label className="block">
              <span className={LABEL}>Price for one, in yen</span>
              <input type="number" inputMode="numeric" min={0} step={1} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="3500" className={FIELD} />
            </label>
            <label className="block">
              <span className={LABEL}>How many</span>
              <input type="number" inputMode="numeric" min={1} step={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} className={FIELD} />
            </label>
          </div>
          <label className="block">
            <span className={LABEL}>Store or area</span>
            <input type="text" list="shopping-stores" autoComplete="off" value={store} onChange={(e) => setStore(e.target.value)} placeholder="e.g. Nakano Broadway" className={FIELD} />
            <datalist id="shopping-stores">
              {stores.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </label>
          <label className="block">
            <span className={LABEL}>Notes</span>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Size, color, who it's for" className={`${FIELD} resize-y`} />
          </label>
          <div className="flex items-center gap-4">
            {image && (
              <div className="relative">
                <img src={image} alt="Photo of the item" className="h-20 w-20 rounded-lg object-cover" />
                <button
                  type="button"
                  onClick={() => {
                    setAdded(null);
                    setKeepsPhoto(false);
                  }}
                  aria-label="Remove photo"
                  className="absolute -top-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full border border-line/[0.16] bg-canvas text-ink"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            <div>
              <PicturePicker
                label={image ? "Change photo" : "Add a photo"}
                room={1}
                read={readShoppingPhoto}
                onPick={([picked]) => setAdded(picked)}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-line/[0.12] px-3 text-[12px] font-medium text-ink hover:bg-line/[0.05]"
              />
            </div>
          </div>
          {problem && <p role="alert" className="text-[12px] text-danger">{problem}</p>}
          <div className="flex items-center gap-2 pt-1">
            {item && (
              <Button
                type="button"
                variant="ghost"
                className="mr-auto text-danger"
                onClick={() => {
                  onDelete(item.id);
                  onClose();
                }}
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </Button>
            )}
            <Button type="button" variant="ghost" className="ml-auto" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="accent" type="submit">
              Save
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
