import { useMemo } from "react";
import { useTodayKey } from "@/hooks/useNow";
import { dayOf, formatHours, shiftDates, weeksOfMonth, type ShiftDay } from "@/lib/shifts";
import { shortDate, weekdayName } from "@/lib/when";
import type { ShiftsState } from "@/types/shifts";
import { clockRange } from "./ShiftDayDialog";

/** What the small tag on a changed day says */
function tagOf(day: ShiftDay): string {
  if (day.timeOff) return "Time off";
  if (day.shifts.some((s) => s.kind === "added")) return "Added";
  if (day.shifts.some((s) => s.kind === "changed")) return "Changed";
  if (day.dropped.length > 0) return "Dropped";
  return "Extra time";
}

export function ShiftCalendar({
  state,
  month,
  onPickDay,
}: {
  state: ShiftsState;
  month: string;
  onPickDay: (date: string) => void;
}) {
  const today = useTodayKey();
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
      <div className="grid grid-cols-7 gap-0.5 p-1.5">
        {days.map((day) => {
          const minutes = [...day.shifts, ...day.extraTime].reduce((sum, s) => sum + s.minutes, 0);
          const tag = day.changed ? tagOf(day) : "";
          const inMonth = day.date.startsWith(month);
          const label = [
            shortDate(day.date, true),
            minutes > 0 && formatHours(minutes),
            ...day.shifts.map(clockRange),
            day.shifts.length === 0 && "no shift",
            tag.toLowerCase(),
          ]
            .filter(Boolean)
            .join(", ");
          return (
            <button
              key={day.date}
              type="button"
              aria-label={label}
              aria-current={day.date === today ? "date" : undefined}
              onClick={() => onPickDay(day.date)}
              className={`relative flex min-h-14 min-w-0 flex-col items-center gap-0.5 rounded-lg py-1.5 transition-colors hover:bg-line/[0.08] sm:min-h-20 ${
                day.shifts.length > 0 && inMonth ? "bg-[var(--ws-accent-soft)]" : ""
              }`}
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
      <p className="border-t border-line/[0.07] px-4 py-2.5 text-[11.5px] text-ink-soft">
        Tap a day to change it.
        <span className="sm:hidden">
          {" "}
          <span className="mx-0.5 inline-block h-1.5 w-1.5 rounded-full bg-ink align-middle" /> marks days that differ from your
          regular shifts.
        </span>
      </p>
    </section>
  );
}
