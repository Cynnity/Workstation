import { useState } from "react";
import { FIELD, LABEL } from "@/components/formStyles";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Flashcards } from "@/hooks/useFlashcards";
import type { FlashcardFolder } from "@/types/flashcards";
import type { HubClass } from "@/types/hub";
import { DialogButtons } from "./parts";

export function FolderDialog({
  flashcards,
  folder,
  classes,
  onSaved,
  onClose,
}: {
  flashcards: Flashcards;
  /** Null for a new one */
  folder: FlashcardFolder | null;
  classes: HubClass[];
  onSaved?: (id: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(folder?.name ?? "");
  const [classId, setClassId] = useState(folder?.classId ?? "");

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{folder ? "Edit folder" : "New folder"}</DialogTitle>
          <DialogDescription className="text-ink-soft">
            {classes.length > 0 ? "Link it to a class to open it from My Hub." : "Add your classes in My Hub to link a folder to one."}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            onSaved?.(flashcards.saveFolder({ name: name.trim(), ...(classId && { classId }) }, folder?.id));
            onClose();
          }}
        >
          {classes.length > 0 && (
            <label className="block">
              <span className={LABEL}>Class</span>
              <select
                value={classId}
                onChange={(e) => {
                  setClassId(e.target.value);
                  const picked = classes.find((c) => c.id === e.target.value);
                  if (picked && !name.trim()) setName(picked.name);
                }}
                className={FIELD}
              >
                <option value="">No class</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </label>
          )}
          <label className="block">
            <span className={LABEL}>Name</span>
            <input type="text" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Biology" className={FIELD} />
          </label>
          <DialogButtons
            onDelete={
              folder
                ? () => {
                    flashcards.removeFolder(folder.id);
                    onClose();
                  }
                : undefined
            }
            onCancel={onClose}
            save={folder ? "Save" : "Create folder"}
            disabled={!name.trim()}
          />
        </form>
      </DialogContent>
    </Dialog>
  );
}
