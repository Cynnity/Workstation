import { useState, type FormEvent, type ReactNode } from "react";
import { Clock, Plus } from "lucide-react";
import { FIELD, LABEL } from "@/components/formStyles";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Shifts } from "@/hooks/useShifts";
import { addShift, dayOf, formatHours, formatRange, setDay, type DayShift } from "@/lib/shifts";
import { formatClock, shortDate } from "@/lib/when";
import type { ShiftHours } from "@/types/shifts";
import { HoursNote, ShiftHoursFields, WeekWarning } from "./ShiftHoursFields";

const TAG = { regular: "", changed: "Changed", added: "Added" };

export const clockRange = ({ start, end }: ShiftHours) => `${formatClock(start)} – ${formatClock(end)}`;

/** Everything about one day: change or drop its shift, add one, or add extra time. */
export function ShiftDayDialog({ date, shifts, onClose }: { date: string; shifts: Shifts; onClose: () => void }) {
  const { state } = shifts;
  const day = dayOf(state, date);
  const isEmpty = !day.shifts.length && !day.dropped.length && !day.extraTime.length && !day.timeOff;
  /** The shift being changed, or a new one, or extra time */
  const [editing, setEditing] = useState<DayShift | "new" | "extra" | null>(isEmpty ? "new" : null);
  const usual = state.rules[state.rules.length - 1];
  const [hours, setHours] = useState<ShiftHours>(startHours);
  const [extra, setExtra] = useState("");

  function startHours(): ShiftHours {
    return usual ? { start: usual.start, end: usual.end, breakMin: usual.breakMin } : { start: "09:00", end: "17:00" };
  }

  const after = () => {
    if (editing && typeof editing === "object" && editing.ruleId) return setDay(state, editing.ruleId, date, hours);
    const id = editing && typeof editing === "object" ? editing.key : "preview";
    return addShift(state, { ...hours, id, date, createdAt: Date.now() });
  };

  function saveHours(e: FormEvent) {
    e.preventDefault();
    if (!hours.start || !hours.end) return;
    if (editing === "new") shifts.saveAdded(date, hours);
    else if (editing && typeof editing === "object") {
      if (editing.ruleId) shifts.setDay(editing.ruleId, date, hours);
      else shifts.saveAdded(date, hours, editing.key);
    }
    onClose();
  }

  const extraMinutes = Math.round((Number.parseFloat(extra) || 0) * 60);
  function saveExtra(e: FormEvent) {
    e.preventDefault();
    if (extraMinutes <= 0) return;
    shifts.addExtraTime(date, extraMinutes);
    onClose();
  }

  const change = (shift: DayShift) => {
    setHours({ start: shift.start, end: shift.end, breakMin: shift.breakMin });
    setEditing(shift);
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{shortDate(date, true)}</DialogTitle>
          <DialogDescription className="text-ink-soft">
            {editing === "extra"
              ? "Time you worked outside a shift."
              : editing === "new"
                ? "Adds a shift on this day only."
                : "Changes here are for this day only."}
          </DialogDescription>
        </DialogHeader>

        {!editing && (
          <div className="space-y-2">
            {day.timeOff && (
              <Row
                title="Time off"
                detail={formatRange(day.timeOff)}
                actions={
                  <Button variant="outline" size="sm" onClick={() => shifts.remove("timeOff", day.timeOff!.id, "Time off")}>
                    Remove
                  </Button>
                }
              />
            )}
            {day.holiday && <p className="text-[12.5px] text-ink-soft">{day.holiday}: your regular shifts are off, unless you put them back.</p>}
            {day.shifts.map((shift) => (
              <Row
                key={shift.key}
                title={clockRange(shift)}
                detail={[formatHours(shift.minutes), shift.breakMin && `${shift.breakMin} min break`, TAG[shift.kind]].filter(Boolean).join(" · ")}
                actions={
                  <>
                    <Button variant="outline" size="sm" onClick={() => change(shift)}>
                      Change hours
                    </Button>
                    {shift.kind === "changed" && (
                      <Button variant="ghost" size="sm" onClick={() => shifts.setDay(shift.ruleId!, date, "usual")}>
                        Usual hours
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-danger"
                      onClick={() => (shift.ruleId ? shifts.setDay(shift.ruleId, date, undefined) : shifts.remove("added", shift.key, "Shift"))}
                    >
                      Drop
                    </Button>
                  </>
                }
              />
            ))}
            {day.dropped.map((shift) => (
              <Row
                key={shift.key}
                title={<s>{clockRange(shift)}</s>}
                detail={day.holiday ? `Off for ${day.holiday}` : "Dropped"}
                actions={
                  <Button variant="outline" size="sm" onClick={() => shifts.setDay(shift.ruleId!, date, "usual")}>
                    {day.holiday ? "I’m working" : "Put back"}
                  </Button>
                }
              />
            ))}
            {day.extraTime.map((entry) => (
              <Row
                key={entry.id}
                title={`${formatHours(entry.minutes)} extra`}
                detail="Worked outside a shift"
                actions={
                  <Button variant="ghost" size="sm" className="text-danger" onClick={() => shifts.remove("extraTime", entry.id, "Extra time")}>
                    Delete
                  </Button>
                }
              />
            ))}
            {isEmpty && <p className="py-2 text-[12.5px] text-ink-soft">No shift on this day.</p>}
            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                variant="outline"
                onClick={() => {
                  setHours(startHours());
                  setEditing("new");
                }}
              >
                <Plus className="h-4 w-4" />
                Add a shift
              </Button>
              <Button variant="outline" onClick={() => setEditing("extra")}>
                <Clock className="h-4 w-4" />
                Add extra time
              </Button>
            </div>
          </div>
        )}

        {editing && editing !== "extra" && (
          <form className="space-y-3" onSubmit={saveHours}>
            <ShiftHoursFields value={hours} onChange={setHours} />
            <HoursNote date={date} hours={hours} after={hours.start && hours.end ? after() : undefined} />
            <div className="flex items-center gap-2 pt-1">
              {editing === "new" && (
                <Button type="button" variant="ghost" className="mr-auto" onClick={() => setEditing("extra")}>
                  Extra time instead
                </Button>
              )}
              <Button type="button" variant="ghost" className="ml-auto" onClick={onClose}>
                Cancel
              </Button>
              <Button variant="accent" type="submit">
                {editing === "new" ? "Add shift" : "Save"}
              </Button>
            </div>
          </form>
        )}

        {editing === "extra" && (
          <form className="space-y-3" onSubmit={saveExtra}>
            <label className="block">
              <span className={LABEL}>Hours</span>
              <input type="number" inputMode="decimal" required min="0.01" max="24" step="any" value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="1.5" className={FIELD} />
            </label>
            {extraMinutes > 0 && (
              <div className="text-[12px]">
                <WeekWarning state={{ ...state, extraTime: [...state.extraTime, { id: "preview", date, minutes: extraMinutes }] }} date={date} />
              </div>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button variant="accent" type="submit">
                Add time
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Row({ title, detail, actions }: { title: ReactNode; detail: string; actions: ReactNode }) {
  return (
    <div className="rounded-xl border border-line/[0.08] bg-line/[0.03] px-3 py-2.5">
      <div className="text-[13.5px] font-medium text-ink">{title}</div>
      <div className="text-[12px] text-ink-soft">{detail}</div>
      <div className="mt-2 flex flex-wrap gap-1.5">{actions}</div>
    </div>
  );
}
