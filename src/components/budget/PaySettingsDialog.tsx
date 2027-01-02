import { useState, type FormEvent } from "react";
import { FIELD, LABEL } from "@/components/formStyles";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useTodayKey } from "@/hooks/useNow";
import type { Shifts } from "@/hooks/useShifts";
import { periodOf, rateOn, setRate } from "@/lib/pay";
import { formatRange } from "@/lib/shifts";
import { shortDate, WEEK, weekdayName } from "@/lib/when";

const numberOr = (text: string) => (text.trim() === "" ? undefined : Math.max(0, Number(text)));

export function PaySettingsDialog({ shifts, onClose }: { shifts: Shifts; onClose: () => void }) {
  const { state } = shifts;
  const today = useTodayKey();
  const oldRate = state.rates.length > 0 ? rateOn(state, today) : undefined;
  const [rate, setRateText] = useState(oldRate === undefined ? "" : String(oldRate));
  const [rateFrom, setRateFrom] = useState(today);
  const [start, setStart] = useState(state.periods?.start ?? "");
  const [weeks, setWeeks] = useState(state.periods?.weeks ?? 2);
  const [after, setAfter] = useState(String(state.periods?.paydayAfter ?? 7));
  const [limit, setLimit] = useState(state.weekLimit ? String(state.weekLimit) : "");
  const [weekStartsOn, setWeekStartsOn] = useState(state.weekStartsOn ?? 0);

  const newRate = numberOr(rate);
  const raised = oldRate !== undefined && newRate !== undefined && newRate !== oldRate;
  const paydayAfter = Math.round(numberOr(after) ?? 0);
  const current = start ? periodOf({ start, weeks, paydayAfter }, today) : null;

  function save(e: FormEvent) {
    e.preventDefault();
    shifts.update((s) => {
      const next = { ...s, weekStartsOn };
      if (start) next.periods = { start, weeks, paydayAfter };
      else delete next.periods;
      const weekLimit = numberOr(limit);
      if (weekLimit) next.weekLimit = weekLimit;
      else delete next.weekLimit;
      if (newRate === undefined || newRate === oldRate) return next;
      return setRate(next, newRate, raised && rateFrom ? rateFrom : (s.rules[0]?.from ?? today));
    });
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Pay and hours</DialogTitle>
          <DialogDescription className="text-ink-soft">Saved with your own data, never in the app’s public code.</DialogDescription>
        </DialogHeader>
        <form className="space-y-3" onSubmit={save}>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block min-w-0">
              <span className={LABEL}>Hourly rate ($)</span>
              <input type="number" inputMode="decimal" min={0} step="0.01" value={rate} onChange={(e) => setRateText(e.target.value)} className={FIELD} />
            </label>
            {raised && (
              <label className="block min-w-0">
                <span className={LABEL}>New rate starts on</span>
                <input type="date" required value={rateFrom} onChange={(e) => setRateFrom(e.target.value)} className={FIELD} />
              </label>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block min-w-0">
              <span className={LABEL}>A pay period starts on</span>
              <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className={FIELD} />
            </label>
            <label className="block min-w-0">
              <span className={LABEL}>You’re paid</span>
              <select value={weeks} onChange={(e) => setWeeks(Number(e.target.value))} className={FIELD}>
                {[1, 2, 3, 4].map((n) => (
                  <option key={n} value={n}>
                    {n === 1 ? "Every week" : `Every ${n} weeks`}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="block">
            <span className={LABEL}>Days from the end of a period to payday</span>
            <input type="number" inputMode="numeric" min={0} max={60} step={1} value={after} onChange={(e) => setAfter(e.target.value)} className={FIELD} />
          </label>
          {current && (
            <p className="text-[12px] text-ink-soft" aria-live="polite">
              This period: {formatRange(current)}, paid on {shortDate(current.payday, true)}. Check this with your last pay stub.
            </p>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block min-w-0">
              <span className={LABEL}>Warn above, hours a week</span>
              <input type="number" inputMode="decimal" min={0} step="any" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="No limit" className={FIELD} />
            </label>
            <label className="block min-w-0">
              <span className={LABEL}>Week starts on</span>
              <select value={weekStartsOn} onChange={(e) => setWeekStartsOn(Number(e.target.value))} className={FIELD}>
                {WEEK.map((day) => (
                  <option key={day} value={day}>
                    {weekdayName(day, "long")}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={onClose}>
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
