import { useState } from "react";
import { FIELD, LABEL } from "@/components/formStyles";
import { WeekdayPicker } from "@/components/WeekdayPicker";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Hub } from "@/hooks/useHub";
import { normalizeUrl } from "@/lib/hub";
import type { HubClass } from "@/types/hub";

export function ClassDialog({
  hub,
  item,
  onClose,
}: {
  hub: Hub;
  item: HubClass | null;
  onClose: () => void;
}) {
  const [name, setName] = useState(item?.name ?? "");
  const [days, setDays] = useState(item?.days ?? []);
  const [start, setStart] = useState(item?.start ?? "09:00");
  const [end, setEnd] = useState(item?.end ?? "10:15");
  const [place, setPlace] = useState(item?.place ?? "");
  const [url, setUrl] = useState(item?.url ?? "");
  const address = normalizeUrl(url);
  const badTimes = days.length > 0 && (!start || !end || end <= start);
  const badUrl = url.trim() !== "" && !address;

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || badTimes || badUrl) return;
    hub.saveClass(
      {
        name: name.trim(),
        days,
        start,
        end,
        ...(place.trim() && { place: place.trim() }),
        ...(address && { url: address }),
      },
      item?.id,
    );
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg">{item ? "Edit class" : "Add a class"}</DialogTitle>
          <DialogDescription className="text-ink-soft">
            Leave the days off for an online class.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-3">
          <div>
            <label htmlFor="class-name" className={LABEL}>Class</label>
            <input id="class-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="BIO 101" maxLength={60} className={FIELD} />
          </div>
          <WeekdayPicker value={days} onChange={setDays} />
          {days.length > 0 && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="class-start" className={LABEL}>Starts</label>
                <input id="class-start" type="time" value={start} onChange={(e) => setStart(e.target.value)} className={FIELD} />
              </div>
              <div>
                <label htmlFor="class-end" className={LABEL}>Ends</label>
                <input id="class-end" type="time" value={end} onChange={(e) => setEnd(e.target.value)} className={FIELD} />
              </div>
            </div>
          )}
          {badTimes && <p className="text-[12px] text-warn">It has to end after it starts.</p>}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="class-place" className={LABEL}>Room (optional)</label>
              <input id="class-place" value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Hall B 204" maxLength={60} className={FIELD} />
            </div>
            <div>
              <label htmlFor="class-url" className={LABEL}>Canvas page (optional)</label>
              <input id="class-url" value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" autoCapitalize="none" spellCheck={false} aria-invalid={badUrl} placeholder="Paste its link" className={FIELD} />
            </div>
          </div>
          {badUrl && <p className="text-[12px] text-warn">That doesn’t look like a web address.</p>}
          <div className="flex justify-between gap-2">
            {item ? (
              <Button type="button" variant="destructive" onClick={() => { hub.remove("classes", item.id); onClose(); }}>
                Delete
              </Button>
            ) : (
              <span />
            )}
            <Button variant="accent" type="submit" disabled={!name.trim() || badTimes || badUrl}>
              {item ? "Save" : "Add"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
