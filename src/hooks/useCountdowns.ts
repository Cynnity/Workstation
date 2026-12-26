import { useCallback } from "react";
import { useUndo } from "@/components/ToastProvider";
import { usePersistedState } from "@/hooks/usePersistedState";
import { makeId } from "@/lib/id";
import { removeById } from "@/lib/removeById";
import type { Countdown, CountdownsState } from "@/types/life";

export function useCountdowns() {
  const { state, settled, update } = usePersistedState<CountdownsState>({
    fileName: "countdowns.json",
    createInitial: () => ({ version: 1, updatedAt: 0, items: [] }),
    isValid: (s) => s.version === 1 && Array.isArray(s.items),
  });
  const undo = useUndo();

  const add = useCallback(
    (item: Omit<Countdown, "id">) =>
      update((prev) => ({
        ...prev,
        items: [...prev.items, { ...item, id: makeId("count") }],
      })),
    [update],
  );
  const remove = useCallback(
    (id: string) =>
      update((prev) => {
        const { removed, rest, restore } = removeById(prev.items, id);
        if (removed) {
          undo(removed.title, () =>
            update((now) => ({ ...now, items: restore(now.items) })),
          );
        }
        return { ...prev, items: rest };
      }),
    [update, undo],
  );

  return { items: state.items, settled, add, remove };
}

export type Countdowns = ReturnType<typeof useCountdowns>;
