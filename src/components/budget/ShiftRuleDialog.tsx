import { useState, type FormEvent } from "react";
import { FIELD, LABEL } from "@/components/formStyles";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { WeekdayPicker } from "@/components/WeekdayPicker";
import { useTodayKey } from "@/hooks/useNow";
import type { Shifts } from "@/hooks/useShifts";
import { followUp, makeRule, nextDates, NTH_OPTIONS } from "@/lib/shifts";
import { shortDate } from "@/lib/when";
import type { ShiftHours, ShiftRepeat, ShiftRule } from "@/types/shifts";
import { HoursNote, ShiftHoursFields } from "./ShiftHoursFields";

/** A new regular shift, or a lasting change to one from a date on. */
export function ShiftRuleDialog({ rule, shifts, onClose }: { rule: ShiftRule | null; shifts: Shifts; onClose: () => void }) {
  const today = useTodayKey();
  const [weekdays, setWeekdays] = useState<number[]>(rule ? [rule.weekday] : []);
  const [repeat, setRepeat] = useState<ShiftRepeat>(rule?.repeat ?? "weekly");
  const [nth, setNth] = useState(rule?.nth ?? 1);
  const [hours, setHours] = useState<ShiftHours>(
    rule ? { start: rule.start, end: rule.end, breakMin: rule.breakMin } : { start: "09:00", end: "17:00" },
  );
  const [from, setFrom] = useState(rule && rule.from > today ? rule.from : today);

  const input = { ...hours, repeat, nth };
  const complete = weekdays.length > 0 && Boolean(from && hours.start && hours.end);
  const preview = complete
    ? weekdays
        .flatMap((weekday) => {
          const next = rule ? followUp(rule, from, { ...input, weekday }, "preview") : makeRule("preview", from, { ...input, weekday });
          return nextDates(next, from, 3);
        })
        .sort()
        .slice(0, 3)
    : [];

  function save(e: FormEvent) {
    e.preventDefault();
    if (!complete) return;
    if (rule) shifts.changeRule(rule.id, from, { ...input, weekday: weekdays[0] });
    else shifts.addRules(weekdays, from, input);
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{rule ? "Change regular shift" : "Add a regular shift"}</DialogTitle>
          <DialogDescription className="text-ink-soft">
            {rule ? "For one day only, tap that day in the calendar instead." : "Pick every day with the same hours."}
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-3" onSubmit={save}>
          <WeekdayPicker
            value={weekdays}
            onChange={(days) => {
              const tapped = [0, 1, 2, 3, 4, 5, 6].filter((d) => days.includes(d) !== weekdays.includes(d));
              // One regular shift is on one weekday; a new one can be added for several at once
              if (rule) setWeekdays((now) => (days.length === 0 ? now : tapped));
              else setWeekdays((now) => tapped.reduce((all, d) => (all.includes(d) ? all.filter((x) => x !== d) : [...all, d]), now));
            }}
          />
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block min-w-0">
              <span className={LABEL}>Repeats</span>
              <select value={repeat} onChange={(e) => setRepeat(e.target.value as ShiftRepeat)} className={FIELD}>
                <option value="weekly">Every week</option>
                <option value="biweekly">Every other week</option>
                <option value="monthly">Once a month</option>
              </select>
            </label>
            {repeat === "monthly" && (
              <label className="block min-w-0">
                <span className={LABEL}>Which one</span>
                <select value={nth} onChange={(e) => setNth(Number(e.target.value))} className={FIELD}>
                  {NTH_OPTIONS.map(({ value, label }) => (
                    <option key={value} value={value}>
                      {label} of the month
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <ShiftHoursFields value={hours} onChange={setHours} />
          <label className="block">
            <span className={LABEL}>{rule ? "From this date on" : repeat === "biweekly" ? "First day, in a week you work" : "First day"}</span>
            <input type="date" required min={rule?.from} value={from} onChange={(e) => setFrom(e.target.value)} className={FIELD} />
          </label>
          {complete && <HoursNote date={from} hours={hours} />}
          {preview.length > 0 && (
            <p className="text-[12px] text-ink-soft" aria-live="polite">
              Next: {preview.map((d) => shortDate(d, true)).join("; ")}
            </p>
          )}
          {rule && (
            <p className="text-[12px] text-ink-soft">
              {from > rule.from ? "Shifts before this date stay as they are." : "This changes it from its first day."}
            </p>
          )}
          <div className="flex items-center gap-2 pt-1">
            {rule && (
              <Button
                type="button"
                variant="ghost"
                className="mr-auto text-danger"
                disabled={!from}
                onClick={() => {
                  shifts.stopRule(rule.id, from);
                  onClose();
                }}
              >
                {from > rule.from ? "Stop from this date" : "Delete"}
              </Button>
            )}
            <Button type="button" variant="ghost" className="ml-auto" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="accent" type="submit" disabled={weekdays.length === 0}>
              Save
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
