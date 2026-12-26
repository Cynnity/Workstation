import { useState } from "react";
import { Trash2 } from "lucide-react";
import { FIELD, LABEL } from "@/components/trip/formStyles";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTodayKey } from "@/hooks/useNow";
import type { Habits } from "@/hooks/useHabits";
import { habitRate, habitStreak, isPlanned } from "@/lib/life";
import { formatDay, shiftDateKey } from "@/lib/when";
import type { Habit } from "@/types/life";

const WEEK = [1, 2, 3, 4, 5, 6, 0];
const WEEKS_SHOWN = 12;
// 2023-01-01 was a Sunday
const dayName = (weekday: number, style: "narrow" | "long") =>
  new Date(2023, 0, 1 + weekday).toLocaleDateString(undefined, { weekday: style });

export function HabitDialog({
  habits,
  habitId,
  onClose,
}: {
  habits: Habits;
  /** Null to add a new one */
  habitId: string | null;
  onClose: () => void;
}) {
  const today = useTodayKey();
  const habit = habits.habits.find((h) => h.id === habitId) ?? null;
  const [name, setName] = useState(habit?.name ?? "");
  const [weekdays, setWeekdays] = useState(habit?.weekdays ?? WEEK);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || weekdays.length === 0) return;
    habits.save({ name: name.trim(), weekdays }, habit?.id);
    onClose();
  }

  // Columns are weeks, Monday on top; the last column is this week
  const weekday = (new Date(`${today}T12:00:00`).getDay() + 6) % 7;
  const start = shiftDateKey(today, -weekday - (WEEKS_SHOWN - 1) * 7);
  const days = Array.from({ length: WEEKS_SHOWN * 7 }, (_, i) => shiftDateKey(start, i));

  const toggleDay = (target: Habit, date: string) => habits.toggle(target, date);
  const rate = habit && habitRate(habit, today);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="grid-cols-1 border-line/[0.1] bg-sidebar text-ink sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg">{habit ? habit.name : "New habit"}</DialogTitle>
          <DialogDescription className="text-ink-soft">
            {habit
              ? `${habitStreak(habit, today)} in a row${
                  rate === null ? "" : ` · ${Math.round(rate! * 100)}% over the last 30 days`
                }`
              : "Days you leave out don’t break the streak."}
          </DialogDescription>
        </DialogHeader>

        {habit && (
          <div>
            <div
              className="grid grid-flow-col gap-1"
              style={{ gridTemplateRows: "repeat(7, minmax(0, 1fr))" }}
            >
              {days.map((date) => (
                <button
                  key={date}
                  type="button"
                  disabled={date > today}
                  onClick={() => toggleDay(habit, date)}
                  aria-pressed={Boolean(habit.done[date])}
                  aria-label={formatDay(date, today)}
                  title={formatDay(date, today)}
                  className={`h-6 rounded-[5px] transition-colors disabled:opacity-30 ${
                    habit.done[date]
                      ? "bg-[var(--ws-accent)]"
                      : isPlanned(habit, date)
                        ? "bg-line/[0.12] hover:bg-line/[0.2]"
                        : "bg-line/[0.05] hover:bg-line/[0.12]"
                  } ${date === today ? "ring-1 ring-ink/50" : ""}`}
                />
              ))}
            </div>
            <p className="mt-2 text-[11px] text-ink-muted">
              The last {WEEKS_SHOWN} weeks. Tap a day you forgot to tick.
            </p>
          </div>
        )}

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label htmlFor="habit-name" className={LABEL}>
              Name
            </label>
            <input
              id="habit-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Read 10 pages"
              maxLength={60}
              className={FIELD}
            />
          </div>
          <fieldset>
            <legend className={LABEL}>Days</legend>
            <div className="grid grid-cols-7 gap-1">
              {WEEK.map((day) => {
                const on = weekdays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    aria-pressed={on}
                    aria-label={dayName(day, "long")}
                    onClick={() =>
                      setWeekdays(on ? weekdays.filter((d) => d !== day) : [...weekdays, day])
                    }
                    className={`h-10 rounded-lg text-[13px] font-medium transition-colors ${
                      on
                        ? "bg-[var(--ws-accent)] text-on-accent"
                        : "bg-line/[0.06] text-ink-soft hover:text-ink"
                    }`}
                  >
                    {dayName(day, "narrow")}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <div className="flex items-center justify-between gap-2">
            {habit ? (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  habits.remove(habit.id);
                  onClose();
                }}
                className="gap-1.5 text-ink-soft hover:text-danger"
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </Button>
            ) : (
              <span />
            )}
            <Button
              type="submit"
              disabled={!name.trim() || weekdays.length === 0}
              className="border-transparent bg-[var(--ws-accent)] text-on-accent hover:bg-[var(--ws-accent)] hover:opacity-90"
            >
              {habit ? "Save" : "Add habit"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
