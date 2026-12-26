import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, Flame } from "lucide-react";
import { useTodayKey } from "@/hooks/useNow";
import type { Habits } from "@/hooks/useHabits";
import { habitStreak, habitsToday, isPlanned } from "@/lib/life";
import { shiftDateKey } from "@/lib/when";
import type { Habit } from "@/types/life";

const SPARKS = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2);

/** A small burst around a habit that was just finished. */
function Burst() {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
      {SPARKS.map((angle) => (
        <motion.span
          key={angle}
          initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
          animate={{
            x: Math.cos(angle) * 22,
            y: Math.sin(angle) * 22,
            scale: 0,
            opacity: 0,
          }}
          transition={{ duration: 0.55, ease: "easeOut" }}
          className="absolute h-1.5 w-1.5 rounded-full bg-[var(--ws-accent)]"
        />
      ))}
    </span>
  );
}

function HabitRow({
  habit,
  today,
  onToggle,
  onEdit,
}: {
  habit: Habit;
  today: string;
  onToggle: () => void;
  onEdit: () => void;
}) {
  const reduced = useReducedMotion();
  const [burst, setBurst] = useState(0);
  const done = Boolean(habit.done[today]);
  const streak = habitStreak(habit, today);
  const week = [6, 5, 4, 3, 2, 1, 0].map((ago) => shiftDateKey(today, -ago));

  return (
    <li className="flex items-center gap-1">
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={habit.name}
        onClick={() => {
          if (!done && !reduced) setBurst((n) => n + 1);
          onToggle();
        }}
        className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg hover:bg-line/[0.05]"
      >
        <motion.span
          animate={{ scale: done ? [1, 1.25, 1] : 1 }}
          transition={{ duration: 0.3 }}
          className={`flex h-6 w-6 items-center justify-center rounded-full border-2 transition-colors ${
            done
              ? "border-transparent bg-[var(--ws-accent)] text-on-accent"
              : "border-line/[0.28]"
          }`}
        >
          {done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
        </motion.span>
        {burst > 0 && <Burst key={burst} />}
      </button>
      <button
        type="button"
        onClick={onEdit}
        title="See history or edit"
        className="flex min-h-10 min-w-0 flex-1 items-center justify-between gap-3 rounded-lg px-1.5 text-left hover:bg-line/[0.05]"
      >
        <span className="min-w-0">
          <span className={`block truncate text-[13.5px] ${done ? "text-ink-soft" : "text-ink"}`}>
            {habit.name}
          </span>
          <span className="mt-1 flex gap-1" aria-hidden>
            {week.map((date) => (
              <span
                key={date}
                className={`h-1.5 w-3 rounded-full ${
                  habit.done[date]
                    ? "bg-[var(--ws-accent)]"
                    : isPlanned(habit, date)
                      ? "bg-line/[0.14]"
                      : "bg-line/[0.05]"
                }`}
              />
            ))}
          </span>
        </span>
        {streak > 0 && (
          <span
            className="flex shrink-0 items-center gap-1 text-[12px] font-medium text-ink-soft"
            aria-label={`${streak} in a row`}
          >
            <Flame className="h-3.5 w-3.5 text-[var(--ws-accent)]" />
            {streak}
          </span>
        )}
      </button>
    </li>
  );
}

/** Today's habits, on Home and Today. */
export function HabitList({
  habits,
  limit,
  onEdit,
}: {
  habits: Habits;
  limit?: number;
  onEdit: (habit: Habit | null) => void;
}) {
  const today = useTodayKey();
  const due = habitsToday(habits.habits, today);
  const left = due.filter((h) => !h.done[today]).length;
  // Finished ones make room when there isn't enough of it
  const shown = limit
    ? [...due].sort((a, b) => Number(Boolean(a.done[today])) - Number(Boolean(b.done[today]))).slice(0, limit)
    : due;

  if (habits.habits.length === 0) {
    return (
      <div className="space-y-3">
        <p className="text-[13px] leading-relaxed text-ink-soft">
          Build a routine: read, stretch, drink water. Tick it off each day and
          keep the streak going.
        </p>
        <button
          type="button"
          onClick={() => onEdit(null)}
          className="h-9 rounded-lg bg-[var(--ws-accent)] px-3 text-[13px] font-medium text-on-accent hover:opacity-90"
        >
          Add a habit
        </button>
      </div>
    );
  }

  return (
    <div>
      {due.length === 0 ? (
        <p className="py-2 text-[13px] text-ink-soft">A day off. Nothing planned.</p>
      ) : (
        <ul>
          {shown.map((habit) => (
            <HabitRow
              key={habit.id}
              habit={habit}
              today={today}
              onToggle={() => habits.toggle(habit, today)}
              onEdit={() => onEdit(habit)}
            />
          ))}
        </ul>
      )}
      <AnimatePresence initial={false}>
        {due.length > 0 && left === 0 && (
          <motion.p
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="px-2.5 pt-1 text-[12px] font-medium text-[var(--ws-accent)]"
          >
            All done for today. Nice.
          </motion.p>
        )}
      </AnimatePresence>
      {shown.length < due.length && (
        <p className="px-2.5 pt-1 text-[12px] text-ink-muted">
          {due.length - shown.length} more on Today
        </p>
      )}
    </div>
  );
}
