import { useCallback } from "react";
import { useUndo } from "@/components/ToastProvider";
import { usePersistedState } from "@/hooks/usePersistedState";
import { makeId } from "@/lib/id";
import { removeById } from "@/lib/removeById";
import type { Habit, HabitsState } from "@/types/life";

export function useHabits(onActivity?: () => void) {
  const { state, settled, update } = usePersistedState<HabitsState>({
    fileName: "habits.json",
    createInitial: () => ({ version: 1, updatedAt: 0, habits: [] }),
    isValid: (s) => s.version === 1 && Array.isArray(s.habits),
  });
  const undo = useUndo();

  const toggle = useCallback(
    (habit: Habit, date: string) => {
      const finishing = !habit.done[date];
      update((prev) => ({
        ...prev,
        habits: prev.habits.map((h) => {
          if (h.id !== habit.id) return h;
          const done = { ...h.done };
          if (finishing) done[date] = true;
          else delete done[date];
          return { ...h, done };
        }),
      }));
      if (finishing) onActivity?.();
    },
    [update, onActivity],
  );

  const save = useCallback(
    (details: Pick<Habit, "name" | "weekdays">, id?: string) =>
      update((prev) => ({
        ...prev,
        habits: id
          ? prev.habits.map((h) => (h.id === id ? { ...h, ...details } : h))
          : [
              ...prev.habits,
              { ...details, id: makeId("habit"), done: {}, createdAt: Date.now() },
            ],
      })),
    [update],
  );

  const remove = useCallback(
    (id: string) =>
      update((prev) => {
        const { removed, rest, restore } = removeById(prev.habits, id);
        if (removed) {
          undo(removed.name, () =>
            update((now) => ({ ...now, habits: restore(now.habits) })),
          );
        }
        return { ...prev, habits: rest };
      }),
    [update, undo],
  );

  return { habits: state.habits, settled, toggle, save, remove };
}

export type Habits = ReturnType<typeof useHabits>;
