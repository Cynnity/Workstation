import { useState } from "react";
import { FIELD, LABEL } from "@/components/formStyles";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import type { Flashcards } from "@/hooks/useFlashcards";
import { canSpeak, LANGUAGES } from "@/lib/speech";
import type { FlashcardSet } from "@/types/flashcards";
import { DialogButtons } from "./parts";

export function SetDialog({
  flashcards,
  set,
  startFolder,
  onSaved,
  onDelete,
  onClose,
}: {
  flashcards: Flashcards;
  /** Null for a new one */
  set: FlashcardSet | null;
  startFolder?: string;
  onSaved?: (id: string) => void;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(set?.title ?? "");
  const [folderId, setFolderId] = useState(set ? (set.folderId ?? "") : (startFolder ?? ""));
  const [termLang, setTermLang] = useState(set?.termLang ?? "");
  const [definitionLang, setDefinitionLang] = useState(set?.definitionLang ?? "");
  const [inReview, setInReview] = useState(!set?.reviewOff);

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const details = {
      title: title.trim(),
      folderId: folderId || undefined,
      termLang: termLang || undefined,
      definitionLang: definitionLang || undefined,
      reviewOff: inReview ? undefined : true,
    };
    if (set) flashcards.updateSet(set.id, details);
    else onSaved?.(flashcards.createSet(details));
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{set ? "Edit set" : "New set"}</DialogTitle>
          <DialogDescription className="text-ink-soft">
            {set ? "Its cards and your progress stay as they are." : "Name it, then add cards or import them."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-3">
          <label className="block">
            <span className={LABEL}>Name</span>
            <input type="text" required maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Cell biology, chapter 3" className={FIELD} />
          </label>
          {flashcards.folders.length > 0 && (
            <label className="block">
              <span className={LABEL}>Folder</span>
              <select value={folderId} onChange={(e) => setFolderId(e.target.value)} className={FIELD}>
                <option value="">No folder</option>
                {flashcards.folders.map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
            </label>
          )}
          {canSpeak && (
            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  ["Read terms in", termLang, setTermLang],
                  ["Read definitions in", definitionLang, setDefinitionLang],
                ] as const
              ).map(([label, value, change]) => (
                <label key={label} className="block min-w-0">
                  <span className={LABEL}>{label}</span>
                  <select value={value} onChange={(e) => change(e.target.value)} className={FIELD}>
                    <option value="">Automatic</option>
                    {LANGUAGES.map(([code, name]) => (
                      <option key={code} value={code}>{name}</option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          )}
          <label className="flex min-h-10 items-center justify-between gap-3">
            <span>
              <span className="block text-[13px] text-ink">Include in your daily review</span>
              <span className="block text-[12px] text-ink-soft">Turn it off when a class is over.</span>
            </span>
            <Switch checked={inReview} onCheckedChange={setInReview} aria-label="Include in your daily review" />
          </label>
          <DialogButtons onDelete={onDelete} onCancel={onClose} save={set ? "Save" : "Create set"} disabled={!title.trim()} />
        </form>
      </DialogContent>
    </Dialog>
  );
}
