import { useState } from "react";
import { FIELD, LABEL } from "@/components/trip/formStyles";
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
import { ACCENT_BUTTON } from "./parts";

/** Monday first; Sunday is 0 */
const WEEK = [1, 2, 3, 4, 5, 6, 0];
const dayName = (day: number, style: "short" | "long") =>
  // January 3, 2027 is a Sunday
  new Date(2027, 0, 3 + day).toLocaleDateString(undefined, { weekday: style });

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
      <DialogContent className="grid-cols-1 border-line/[0.1] bg-sidebar text-ink sm:max-w-md">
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
          <fieldset>
            <legend className={LABEL}>Days</legend>
            <div className="grid grid-cols-7 gap-1">
              {WEEK.map((day) => {
                const on = days.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    aria-pressed={on}
                    aria-label={dayName(day, "long")}
                    onClick={() => setDays(on ? days.filter((d) => d !== day) : [...days, day])}
                    className={`h-10 rounded-lg text-[12px] font-medium ${
                      on ? "bg-[var(--ws-accent)] text-on-accent" : "bg-line/[0.05] text-ink-soft hover:text-ink"
                    }`}
                  >
                    {dayName(day, "short")}
                  </button>
                );
              })}
            </div>
          </fieldset>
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
            <Button type="submit" disabled={!name.trim() || badTimes || badUrl} className={ACCENT_BUTTON}>
              {item ? "Save" : "Add"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
