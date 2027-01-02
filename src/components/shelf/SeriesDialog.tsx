import { useState } from "react";
import { DialogButtons } from "@/components/flashcards/parts";
import { FIELD, LABEL } from "@/components/formStyles";
import { PhotoField } from "@/components/PhotoField";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Shelf } from "@/hooks/useShelf";
import type { Picture } from "@/lib/pictures";
import { readShelfPhoto, shelfPhotos } from "@/lib/shelf";
import type { MangaSeries } from "@/types/shelf";

export function SeriesDialog({
  series,
  photo,
  shelf,
  onDeleted,
  onClose,
}: {
  series: MangaSeries;
  photo?: string;
  shelf: Shelf;
  onDeleted: () => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(series.title);
  const [titleJa, setTitleJa] = useState(series.titleJa ?? "");
  const [total, setTotal] = useState(series.total === undefined ? "" : String(series.total));
  const [added, setAdded] = useState<Picture | null>(null);
  const [keeps, setKeeps] = useState(true);
  const [problem, setProblem] = useState("");

  async function save() {
    const old = series.photo;
    const kept = keeps ? old : undefined;
    if (added) await shelfPhotos.save([added]);
    shelf.saveSeries(series.id, {
      title: title.trim(),
      titleJa: titleJa.trim() || undefined,
      total: total === "" ? undefined : Math.min(999, Math.max(1, Math.round(Number(total)))),
      photo: added?.id ?? kept,
    });
    if (old && (added || !kept)) void shelfPhotos.remove([old]);
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit series</DialogTitle>
          <DialogDescription>Both titles are used to recognize its books when you scan.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (title.trim()) save().catch(() => setProblem("Couldn't save. This device may be out of space."));
          }}
        >
          <label className="block">
            <span className={LABEL}>Title</span>
            <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} className={FIELD} />
          </label>
          <label className="block">
            <span className={LABEL}>Japanese title</span>
            <input type="text" lang="ja" value={titleJa} onChange={(e) => setTitleJa(e.target.value)} className={FIELD} />
          </label>
          <label className="block">
            <span className={LABEL}>Volumes in all, if you know</span>
            <input type="number" inputMode="numeric" min={1} max={999} step={1} value={total} onChange={(e) => setTotal(e.target.value)} className={FIELD} />
          </label>
          <PhotoField
            image={added?.image ?? (keeps ? photo : undefined)}
            alt="Your own cover"
            label="Use your own cover"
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
            onDelete={() => {
              onClose();
              onDeleted();
            }}
          />
        </form>
      </DialogContent>
    </Dialog>
  );
}
