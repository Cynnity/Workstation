import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useUndo } from "@/components/ToastProvider";
import { usePersistedState } from "@/hooks/usePersistedState";
import { getSetting, setSetting } from "@/lib/db";
import { DeadlockError, fetchBadge, fetchDeadlockAssets, fetchMatches } from "@/lib/deadlock";
import { fetchPrices } from "@/lib/games";
import { makeId } from "@/lib/id";
import { removeById } from "@/lib/removeById";
import type {
  DeadlockAssets, DeadlockData, DeadlockPlayer, Game, GamesState, PriceBook,
} from "@/types/games";

const DATA_KEY = "games.deadlock";
const ASSETS_KEY = "games.deadlockAssets";
const PRICES_KEY = "games.prices";
const MATCHES_AGE_MS = 15 * 60_000;
const ASSETS_AGE_MS = 7 * 86_400_000;
const PRICES_AGE_MS = 12 * 3_600_000;

/** Runs now, on return to the app and when back online. */
function useWhenActive(run: () => void) {
  useEffect(() => {
    const check = () => {
      if (document.visibilityState === "visible" && navigator.onLine) run();
    };
    check();
    document.addEventListener("visibilitychange", check);
    window.addEventListener("online", check);
    const timer = window.setInterval(check, 5 * 60_000);
    return () => {
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("online", check);
      window.clearInterval(timer);
    };
  }, [run]);
}

/** Match history of the connected player, kept on the device for offline use. */
function useDeadlock(player: DeadlockPlayer | null) {
  const [data, setData] = useState<DeadlockData | null>(null);
  const [assets, setAssets] = useState<DeadlockAssets | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cacheRef = useRef<{ data: DeadlockData | null; assets: DeadlockAssets | null }>({ data: null, assets: null });
  const runningRef = useRef<number | null>(null);
  const triedRef = useRef(0);
  const id = player?.id ?? null;
  const idRef = useRef(id);
  useEffect(() => {
    idRef.current = id;
  });

  useEffect(() => {
    void Promise.all([
      getSetting<DeadlockData | null>(DATA_KEY, null),
      getSetting<DeadlockAssets | null>(ASSETS_KEY, null),
    ]).then(([savedData, savedAssets]) => {
      cacheRef.current = { data: savedData, assets: savedAssets };
      setData(savedData);
      setAssets(savedAssets);
      setLoaded(true);
    });
  }, []);

  const refresh = useCallback(
    async (force: boolean) => {
      if (id === null || !loaded || runningRef.current === id) return;
      const now = Date.now();
      const cache = cacheRef.current;
      const same = cache.data?.playerId === id;
      const fresh = same && now - cache.data!.fetchedAt < MATCHES_AGE_MS;
      if (!force && (fresh || (same && now - triedRef.current < 60_000))) return;
      runningRef.current = id;
      triedRef.current = now;
      setBusy(true);
      try {
        if (!cache.assets || now - cache.assets.fetchedAt > ASSETS_AGE_MS) {
          const next = await fetchDeadlockAssets();
          cache.assets = next;
          setAssets(next);
          void setSetting(ASSETS_KEY, next);
        }
        const [matches, badge] = await Promise.all([fetchMatches(id), fetchBadge(id)]);
        // Someone else may have been connected in the meantime
        if (idRef.current !== id) return;
        const next: DeadlockData = { playerId: id, matches, badge, fetchedAt: Date.now() };
        cache.data = next;
        setData(next);
        setError(null);
        void setSetting(DATA_KEY, next);
      } catch (err) {
        if (idRef.current === id) {
          setError(
            err instanceof DeadlockError
              ? err.message
              : "Couldn’t reach the stats service. Check your connection.",
          );
        }
      } finally {
        if (runningRef.current === id) {
          runningRef.current = null;
          setBusy(false);
        }
      }
    },
    [id, loaded],
  );
  useWhenActive(useCallback(() => void refresh(false), [refresh]));

  return {
    data: data?.playerId === id ? data : null,
    assets,
    busy,
    error,
    refresh: () => void refresh(true),
  };
}

function usePrices(games: Game[]) {
  const [book, setBook] = useState<PriceBook | null>(null);
  const triedRef = useRef(0);
  const ids = useMemo(
    () => games.filter((g) => g.status === "want" && g.priceId).map((g) => g.priceId!).sort().join(","),
    [games],
  );

  useEffect(() => {
    void getSetting<PriceBook>(PRICES_KEY, { fetchedAt: 0, asked: [], prices: {} }).then(setBook);
  }, []);

  const refresh = useCallback(async () => {
    if (!book || !ids) return;
    const list = ids.split(",");
    const missing = list.some((id) => !book.asked.includes(id));
    const now = Date.now();
    if (now - book.fetchedAt < PRICES_AGE_MS && !missing) return;
    if (now - triedRef.current < 10_000) return;
    triedRef.current = now;
    try {
      const next = { fetchedAt: Date.now(), asked: list, prices: await fetchPrices(list) };
      setBook(next);
      await setSetting(PRICES_KEY, next);
    } catch (err) {
      console.warn("[games] No prices:", err);
    }
  }, [book, ids]);
  useWhenActive(useCallback(() => void refresh(), [refresh]));

  return book?.prices ?? {};
}

/** Game library (synced), its prices and Deadlock stats (kept per device). */
export function useGames(onActivity: () => void) {
  const { state, settled, update } = usePersistedState<GamesState>({
    fileName: "games.json",
    createInitial: () => ({ version: 1, updatedAt: 0, games: [] }),
    isValid: (s) => s.version === 1 && Array.isArray(s.games),
  });
  const undo = useUndo();
  const player = state.deadlock ?? null;
  const deadlock = useDeadlock(settled ? player : null);
  const prices = usePrices(state.games);
  const activityRef = useRef(onActivity);
  useEffect(() => {
    activityRef.current = onActivity;
  });

  const actions = useMemo(
    () => ({
      add: (details: Omit<Game, "id" | "addedAt"> & { id?: string }) => {
        update((prev) =>
          prev.games.some((g) => g.id === details.id)
            ? prev
            : {
                ...prev,
                games: [...prev.games, { ...details, id: details.id ?? makeId("game"), addedAt: Date.now() }],
              },
        );
        activityRef.current();
      },
      save: (game: Game) =>
        update((prev) => ({ ...prev, games: prev.games.map((g) => (g.id === game.id ? game : g)) })),
      remove: (id: string) =>
        update((prev) => {
          const { removed, rest, restore } = removeById(prev.games, id);
          if (removed) {
            undo(removed.title, () => update((now) => ({ ...now, games: restore(now.games) })));
          }
          return { ...prev, games: rest };
        }),
      connect: (deadlock: DeadlockPlayer | null) => update((prev) => ({ ...prev, deadlock })),
    }),
    [undo, update],
  );

  return { games: state.games, settled, player, deadlock, prices, ...actions };
}

export type Games = ReturnType<typeof useGames>;
