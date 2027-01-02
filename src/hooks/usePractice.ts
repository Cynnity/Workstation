import { useCallback, useEffect } from "react";
import { usePersistedState } from "@/hooks/usePersistedState";
import { addSession, backfillCards, emptyPractice } from "@/lib/practice";
import { getTodayDateKey } from "@/config/widgets";
import type { CardProgress } from "@/types/flashcards";
import type { PracticeState } from "@/types/rpg";

/** Focus time and studying per day, in `data/practice.json`. */
export function usePractice(cards: CardProgress[], cardsSettled: boolean) {
  const { state, settled, update } = usePersistedState<PracticeState>({
    fileName: "practice.json",
    createInitial: emptyPractice,
    isValid: (s) => s.version === 1 && Array.isArray(s.sessions),
  });

  useEffect(() => {
    if (settled && cardsSettled) update((prev) => backfillCards(prev, cards));
  }, [settled, cardsSettled, cards, update]);

  /** Named after the moment it ends, so one round is never added twice */
  const focused = useCallback(
    (minutes: number, endsAt: number) =>
      update((prev) => addSession(prev, { id: `focus-${endsAt}`, kind: "focus", date: getTodayDateKey(new Date(endsAt)), amount: minutes })),
    [update],
  );
  const studied = useCallback(
    (id: string, amount: number) => update((prev) => addSession(prev, { id, kind: "cards", date: getTodayDateKey(), amount })),
    [update],
  );
  return { sessions: state.sessions, settled, focused, studied };
}
