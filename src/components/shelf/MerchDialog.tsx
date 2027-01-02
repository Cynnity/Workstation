import { useState, type ReactNode } from "react";
import { DialogButtons } from "@/components/flashcards/parts";
import { FIELD, LABEL } from "@/components/formStyles";
import { PhotoField } from "@/components/PhotoField";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Shelf } from "@/hooks/useShelf";
import type { Picture } from "@/lib/pictures";
import { readShelfPhoto, shelfPhotos } from "@/lib/shelf";
import type { MerchItem } from "@/types/shelf";
import { PriceField, priceText, readPrice } from "./fields";

export function MerchDialog({
  item,
  isNew = item === null,
  photo,
  shelf,
  top,
  onClose,
}: {
  /** Null starts an empty one */
  item: MerchItem | null;
  /** Filled in already, but not on the shelf yet. Its photo is saved along with it. */
  isNew?: boolean;
  photo?: string;
  shelf: Shelf;
  top?: ReactNode;
  onClose: () => void;
}) {
  const [name, setName] = useState(item?.name ?? "");
  const [maker, setMaker] = useState(item?.maker ?? "");
  const [from, setFrom] = useState(item?.from ?? "");
  const [quantity, setQuantity] = useState(String(item?.quantity ?? 1));
  const [price, setPrice] = useState(() => priceText(item?.paid, "USD"));
  const [store, setStore] = useState(item?.store ?? "");
  const [boughtOn, setBoughtOn] = useState(item?.boughtOn ?? "");
  const [notes, setNotes] = useState(item?.notes ?? "");
  const [added, setAdded] = useState<Picture | null>(isNew && item?.photo && photo ? { id: item.photo, image: photo } : null);
  const [keeps, setKeeps] = useState(!isNew);
  const [problem, setProblem] = useState("");
  const names = (pick: (m: MerchItem) => string | undefined) => [...new Set(shelf.state.merch.map(pick).filter((v): v is string => Boolean(v)))].sort();

  async function save() {
    const old = isNew ? undefined : item?.photo;
    const kept = keeps ? old : undefined;
    if (added) await shelfPhotos.save([added]);
    shelf.saveMerch({
      id: item?.id,
      name: name.trim(),
      maker: maker.trim() || undefined,
      from: from.trim() || undefined,
      quantity: Math.max(1, Math.round(Number(quantity)) || 1),
      paid: readPrice(price),
      store: store.trim() || undefined,
      boughtOn: boughtOn || undefined,
      notes: notes.trim() || undefined,
      photo: added?.id ?? kept,
    });
    if (old && (added || !kept)) void shelfPhotos.remove([old]);
    onClose();
  }

  const many = Number(quantity) > 1;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{item && !isNew ? "Edit merch" : item ? "Put on your shelf" : "Add merch"}</DialogTitle>
          <DialogDescription>Only the name is needed. You can add the rest later.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) save().catch(() => setProblem("Couldn't save. This device may be out of space."));
          }}
        >
          {top}
          <div className="grid grid-cols-[minmax(0,1fr)_5rem] gap-3">
            <label>
              <span className={LABEL}>Name</span>
              <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Miku figure" className={FIELD} />
            </label>
            <label>
              <span className={LABEL}>How many</span>
              <input type="number" inputMode="numeric" min={1} step={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} className={FIELD} />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className={LABEL}>Series or artist</span>
              <input type="text" list="shelf-from" autoComplete="off" value={from} onChange={(e) => setFrom(e.target.value)} className={FIELD} />
            </label>
            <label>
              <span className={LABEL}>Maker</span>
              <input type="text" list="shelf-makers" autoComplete="off" value={maker} onChange={(e) => setMaker(e.target.value)} className={FIELD} />
            </label>
            <PriceField label={many ? "Price for all" : "Price"} value={price} onChange={setPrice} />
            <label>
              <span className={LABEL}>Bought on</span>
              <input type="date" value={boughtOn} onChange={(e) => setBoughtOn(e.target.value)} className={FIELD} />
            </label>
          </div>
          {[
            { id: "shelf-from", values: names((m) => m.from) },
            { id: "shelf-makers", values: names((m) => m.maker) },
            { id: "shelf-stores", values: names((m) => m.store) },
          ].map(({ id, values }) => (
            <datalist key={id} id={id}>
              {values.map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
          ))}
          <label className="block">
            <span className={LABEL}>Where you got it</span>
            <input type="text" list="shelf-stores" autoComplete="off" value={store} onChange={(e) => setStore(e.target.value)} className={FIELD} />
          </label>
          <label className="block">
            <span className={LABEL}>Notes</span>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={`${FIELD} resize-y`} />
          </label>
          <PhotoField
            image={added?.image ?? (keeps ? photo : undefined)}
            alt="Photo of the item"
            read={readShelfPhoto}
            onPick={setAdded}
            onRemove={() => {
              setAdded(null);
              setKeeps(false);
            }}
          />
          {problem && <p role="alert" className="text-[12px] text-danger">{problem}</p>}
          <DialogButtons
            save="Save"
            onCancel={onClose}
            onDelete={
              item && !isNew
                ? () => {
                    onClose();
                    shelf.removeMerch(item);
                  }
                : undefined
            }
          />
        </form>
      </DialogContent>
    </Dialog>
  );
}
