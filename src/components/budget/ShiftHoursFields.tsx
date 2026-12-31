import { FIELD, LABEL } from "@/components/formStyles";
import { formatHours, hoursIn, paidMinutes, weekOf } from "@/lib/shifts";
import type { ShiftHours, ShiftsState } from "@/types/shifts";

/** Start, end and unpaid break. */
export function ShiftHoursFields({ value, onChange }: { value: ShiftHours; onChange: (value: ShiftHours) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
      <label className="block min-w-0">
        <span className={LABEL}>Start</span>
        <input type="time" required value={value.start} onChange={(e) => onChange({ ...value, start: e.target.value })} className={FIELD} />
      </label>
      <label className="block min-w-0">
        <span className={LABEL}>End</span>
        <input type="time" required value={value.end} onChange={(e) => onChange({ ...value, end: e.target.value })} className={FIELD} />
      </label>
      <label className="block min-w-0">
        <span className={LABEL}>Unpaid break</span>
        <select value={value.breakMin ?? 0} onChange={(e) => onChange({ ...value, breakMin: Number(e.target.value) || undefined })} className={FIELD}>
          {[...new Set([0, 15, 20, 30, 45, 60, 90, value.breakMin ?? 0])].sort((a, b) => a - b).map((min) => (
            <option key={min} value={min}>
              {min === 0 ? "None" : `${min} min`}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

/** "7.5 h, ends the next day" and a warning when the week gets too long. */
export function HoursNote({ date, hours, after }: { date: string; hours: ShiftHours; after?: ShiftsState }) {
  if (!hours.start || !hours.end) return null;
  return (
    <div className="space-y-1 text-[12px] text-ink-soft" aria-live="polite">
      <p>
        {formatHours(paidMinutes(date, hours))} paid{hours.end <= hours.start ? ", ends the next day" : ""}
      </p>
      {after && <WeekWarning state={after} date={date} />}
    </div>
  );
}

export function WeekWarning({ state, date }: { state: ShiftsState; date: string }) {
  const { from, to } = weekOf(date, state.weekStartsOn);
  const { total } = hoursIn(state, from, to);
  if (!state.weekLimit || total <= state.weekLimit * 60) return null;
  return (
    <p className="text-danger">
      This week would be {formatHours(total)}, over your limit of {formatHours(state.weekLimit * 60)}.
    </p>
  );
}
