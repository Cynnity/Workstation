import { useCallback, useEffect, useMemo, useState } from "react";
import { useToast } from "@/components/ToastProvider";
import { useTodayKey } from "@/hooks/useNow";
import { usePersistedState } from "@/hooks/usePersistedState";
import { announce, claim, emptyRpg, SKILLS, summarizeRpg, type Quest, type RpgData, type RpgNews } from "@/lib/rpg";
import type { RpgState } from "@/types/rpg";

/** A moment for the other records to come in, as a sync brings them one by one */
const SETTLE_MS = 1_200;

export function useRpgFile() {
  return usePersistedState<RpgState>({
    fileName: "rpg.json",
    createInitial: emptyRpg,
    isValid: (s) => s.version === 1 && Array.isArray(s.claimed) && Array.isArray(s.badges),
  });
}

/** Levels, quests and badges, worked out from the other sections. `ready` once all of those are loaded. */
export function useRpg({ state, update }: ReturnType<typeof useRpgFile>, data: RpgData, ready: boolean) {
  const { show } = useToast();
  const today = useTodayKey();
  const off = Boolean(state.off);

  // The trips come in a new list every time, so that one is compared item by item
  const [trips, setTrips] = useState(data.trips);
  if (trips.length !== data.trips.length || trips.some((t, i) => t !== data.trips[i])) setTrips(data.trips);
  const { workouts, sessions, habits, tasks, budget, hasCards } = data;
  const summary = useMemo(
    () => (off ? null : summarizeRpg({ workouts, sessions, habits, tasks, trips, budget, hasCards }, state, today)),
    [off, workouts, sessions, habits, tasks, trips, budget, hasCards, state, today],
  );

  const [news, setNews] = useState<RpgNews | null>(null);
  useEffect(() => {
    if (!ready || !summary) return;
    const timer = window.setTimeout(() => {
      const found = announce(state, summary, today);
      if (found.state === state) return;
      update((prev) => announce(prev, summary, today).state);
      if (!found.news) return;
      if (found.news.level) return setNews(found.news);
      const { skills, badges, titles } = found.news;
      show({
        key: "rpg",
        message: badges.length > 0 ? `New badge: ${badges.join(", ")}` : skills.map((s) => `${SKILLS.find((x) => x.id === s.id)!.name} is now level ${s.level}`).join(", "),
        detail: titles.length > 0 ? `New title: ${titles.join(", ")}` : undefined,
        durationMs: 5_000,
      });
    }, SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [ready, summary, state, today, update, show]);

  return {
    off,
    summary,
    title: state.title,
    news,
    closeNews: useCallback(() => setNews(null), []),
    claim: useCallback((quest: Quest) => update((prev) => claim(prev, quest, Date.now())), [update]),
    pickTitle: useCallback((title: string) => update((prev) => ({ ...prev, title })), [update]),
    setOff: useCallback((next: boolean) => update((prev) => ({ ...prev, off: next })), [update]),
  };
}

export type Rpg = ReturnType<typeof useRpg>;
