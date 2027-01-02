import { useState, type FormEvent } from "react";
import { TriangleAlert } from "lucide-react";
import { FIELD, LABEL } from "@/components/formStyles";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { dayOf, moveDays } from "@/lib/shifts";
import { daysBetween, shiftDateKey, shortDate } from "@/lib/when";
import type { ShiftsState } from "@/types/shifts";

/** Moves the shifts on these days together. `dates` are in order and each has a shift. */
export function MoveDaysDialog({
  state,
  dates,
  onMove,
  onClose,
}: {
  state: ShiftsState;
  dates: string[];
  onMove: (by: number) => void;
  onClose: () => void;
}) {
  const [to, setTo] = useState(shiftDateKey(dates[0], 1));
  const by = to ? daysBetween(dates[0], to) : 0;
  const targets = dates.map((d) => shiftDateKey(d, by));
  const after = by ? moveDays(state, dates, by, () => "preview", Date.now()) : state;
  const double = by ? targets.filter((d) => dayOf(after, d).shifts.length > 1) : [];

  function save(e: FormEvent) {
    e.preventDefault();
    if (!by) return;
    onMove(by);
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{dates.length === 1 ? "Move this day’s shift" : `Move the shifts on ${dates.length} days`}</DialogTitle>
          <DialogDescription className="text-ink-soft">
            {dates.length === 1 ? "Only this once. Your regular shifts stay the same." : "They all move by the same number of days, and keep their hours."}
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-3" onSubmit={save}>
          <label className="block">
            <span className={LABEL}>Move {shortDate(dates[0], true)} to</span>
            <input type="date" required value={to} onChange={(e) => setTo(e.target.value)} className={FIELD} />
          </label>
          {by !== 0 && dates.length > 1 && (
            <p className="text-[12px] text-ink-soft" aria-live="polite">
              {Math.abs(by)} {Math.abs(by) === 1 ? "day" : "days"} {by > 0 ? "later" : "earlier"}: {shortDate(targets[0], true)} to{" "}
              {shortDate(targets[targets.length - 1], true)}.
            </p>
          )}
          {double.length > 0 && (
            <p className="flex items-start gap-1.5 text-[12px] text-danger">
              <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {double.map((d) => shortDate(d)).join(", ")} will have more than one shift, and all of them count.
            </p>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="accent" type="submit" disabled={!by}>
              Move
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
