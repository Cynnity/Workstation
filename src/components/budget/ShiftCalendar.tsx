import { useMemo, useRef, useState, type PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import { useTodayKey } from "@/hooks/useNow";
import type { Shifts } from "@/hooks/useShifts";
import { dayOf, formatHours, shiftDates, weeksOfMonth, type ShiftDay } from "@/lib/shifts";
import { shortDate, weekdayName } from "@/lib/when";
import { MoveDaysDialog } from "./MoveDaysDialog";
import { clockRange } from "./ShiftDayDialog";

/** How long a finger rests on a day before it's selected, so scrolling still works */
const HOLD_MS = 400;

/** What the small tag on a changed day says */
function tagOf(day: ShiftDay): string {
  if (day.timeOff) return "Time off";
  if (day.holiday && day.shifts.length === 0) return "Holiday";
  if (day.shifts.some((s) => s.kind === "added")) return "Added";
  if (day.shifts.some((s) => s.kind === "changed")) return "Changed";
  if (day.holiday) return "Holiday";
  if (day.dropped.length > 0) return "Dropped";
  return "Extra time";
}

export function ShiftCalendar({
  shifts,
  month,
  onPickDay,
}: {
  shifts: Shifts;
  month: string;
  onPickDay: (date: string) => void;
}) {
  const { state } = shifts;
  const today = useTodayKey();
  /** Null when not selecting. Kept while going to another month */
  const [selected, setSelected] = useState<string[] | null>(null);
  const [moving, setMoving] = useState(false);
  const hold = useRef<{ timer: number; x: number; y: number; done: boolean }>({ timer: 0, x: 0, y: 0, done: false });

  const toggle = (date: string) =>
    setSelected((now) => (now?.includes(date) ? now.filter((d) => d !== date) : [...(now ?? []), date].sort()));
  const stopHold = () => window.clearTimeout(hold.current.timer);
  function startHold(e: PointerEvent, date: string) {
    stopHold();
    const press = { timer: 0, x: e.clientX, y: e.clientY, done: false };
    hold.current = press;
    if (selected || e.button !== 0) return;
    press.timer = window.setTimeout(() => {
      press.done = true;
      toggle(date);
    }, HOLD_MS);
  }
  const moveHold = (e: PointerEvent) => {
    if (Math.hypot(e.clientX - hold.current.x, e.clientY - hold.current.y) > 8) stopHold();
  };
  function pick(date: string) {
    // The tap that ends a hold isn't another one
    if (hold.current.done) hold.current.done = false;
    else if (selected) toggle(date);
    else onPickDay(date);
  }

  const picked = (selected ?? []).map((d) => dayOf(state, d));
  const withShifts = picked.filter((d) => d.shifts.length > 0).map((d) => d.date);
  const withDropped = picked.filter((d) => d.dropped.length > 0).map((d) => d.date);
  function change(dates: string[], what: Parameters<Shifts["changeDays"]>[1]) {
    shifts.changeDays(dates, what);
    setMoving(false);
    setSelected(null);
  }

  const days = useMemo(
    () => weeksOfMonth(month, state.weekStartsOn).flatMap((w) => shiftDates(w.from, w.to)).map((d) => dayOf(state, d)),
    [state, month],
  );

  return (
    <section aria-label="Shift calendar" className="overflow-hidden rounded-2xl border border-line/[0.08] bg-card">
      <div className="grid grid-cols-7 border-b border-line/[0.07]" aria-hidden>
        {Array.from({ length: 7 }, (_, i) => ((state.weekStartsOn ?? 0) + i) % 7).map((weekday) => (
          <div key={weekday} className="py-2 text-center text-[11px] font-medium text-ink-muted">
            {weekdayName(weekday)}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-0.5 p-1.5" onPointerMove={moveHold} onPointerUp={stopHold} onPointerCancel={stopHold} onPointerLeave={stopHold}>
        {days.map((day) => {
          const minutes = [...day.shifts, ...day.extraTime].reduce((sum, s) => sum + s.minutes, 0);
          const tag = day.changed ? tagOf(day) : "";
          const inMonth = day.date.startsWith(month);
          const label = [
            shortDate(day.date, true),
            minutes > 0 && formatHours(minutes),
            ...day.shifts.map(clockRange),
            day.shifts.length === 0 && "no shift",
            day.holiday ?? tag.toLowerCase(),
          ]
            .filter(Boolean)
            .join(", ");
          return (
            <button
              key={day.date}
              type="button"
              aria-label={label}
              aria-current={day.date === today ? "date" : undefined}
              aria-pressed={selected ? selected.includes(day.date) : undefined}
              onPointerDown={(e) => startHold(e, day.date)}
              onClick={() => pick(day.date)}
              // A long press would open the browser's own menu
              onContextMenu={(e) => hold.current.done && e.preventDefault()}
              className={`relative flex min-h-14 min-w-0 touch-manipulation select-none [-webkit-touch-callout:none] flex-col items-center gap-0.5 rounded-lg py-1.5 transition-colors hover:bg-line/[0.08] sm:min-h-20 ${
                day.shifts.length > 0 && inMonth ? "bg-[var(--ws-accent-soft)]" : ""
              } ${selected?.includes(day.date) ? "ring-2 ring-[var(--ws-accent)] ring-inset" : ""}`}
            >
              <span
                className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 font-mono text-[11px] font-medium ${
                  day.date === today ? "bg-[var(--ws-accent)] text-on-accent" : inMonth ? "text-ink" : "text-ink-soft"
                }`}
              >
                {Number(day.date.slice(8))}
              </span>
              {minutes > 0 && <span className={`text-[11px] font-medium ${inMonth ? "text-ink" : "text-ink-soft"}`}>{formatHours(minutes)}</span>}
              {day.shifts.map((shift) => (
                <span key={shift.key} className="hidden max-w-full px-0.5 text-center text-[11px] leading-tight text-ink-soft lg:block">
                  {clockRange(shift)}
                </span>
              ))}
              {tag && (
                <>
                  <span className="hidden rounded-full border border-line/[0.14] px-1.5 text-[11px] text-ink-soft sm:block">{tag}</span>
                  <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-ink sm:hidden" />
                </>
              )}
            </button>
          );
        })}
      </div>
      {selected ? (
        <div role="group" aria-label="Selected days" className="border-t border-line/[0.07] px-4 py-3">
          <p className="text-[12.5px] text-ink" aria-live="polite">
            {selected.length === 0 ? "Tap the days you want." : `${selected.length} ${selected.length === 1 ? "day" : "days"} selected`}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Button variant="outline" size="sm" disabled={withShifts.length === 0} onClick={() => setMoving(true)}>
              Move
            </Button>
            <Button variant="outline" size="sm" className="text-danger" disabled={withShifts.length === 0} onClick={() => change(withShifts, "drop")}>
              Drop
            </Button>
            {withDropped.length > 0 && (
              <Button variant="outline" size="sm" onClick={() => change(withDropped, "putBack")}>
                Put back
              </Button>
            )}
            <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setSelected(null)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3 border-t border-line/[0.07] px-4 py-2.5">
          <p className="min-w-0 flex-1 text-[11.5px] text-ink-soft">
            Tap a day to change it, or hold it to select several.
            <span className="sm:hidden">
              {" "}
              <span className="mx-0.5 inline-block h-1.5 w-1.5 rounded-full bg-ink align-middle" /> marks days that differ from your
              regular shifts.
            </span>
          </p>
          <Button variant="outline" size="sm" onClick={() => setSelected([])}>
            Select
          </Button>
        </div>
      )}
      {moving && withShifts.length > 0 && (
        <MoveDaysDialog state={state} dates={withShifts} onMove={(moveBy) => change(withShifts, { moveBy })} onClose={() => setMoving(false)} />
      )}
    </section>
  );
}
