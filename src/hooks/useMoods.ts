import { useCallback } from "react";
import { usePersistedState } from "@/hooks/usePersistedState";
import type { Mood, MoodsState } from "@/types/life";

export function useMoods() {
  const { state, settled, update } = usePersistedState<MoodsState>({
    fileName: "moods.json",
    createInitial: () => ({ version: 1, updatedAt: 0, days: [] }),
    isValid: (s) => s.version === 1 && Array.isArray(s.days),
  });
  /** Picking the same one again takes it away */
  const pick = useCallback(
    (date: string, mood: Mood) =>
      update((prev) => {
        const old = prev.days.find((d) => d.id === date);
        const others = prev.days.filter((d) => d !== old);
        return { ...prev, days: old?.mood === mood ? others : [...others, { id: date, mood }] };
      }),
    [update],
  );
  return { days: state.days, settled, pick };
}

export type Moods = ReturnType<typeof useMoods>;
