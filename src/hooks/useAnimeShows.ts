import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useToast } from "@/components/ToastProvider";
import { usePersistedState } from "@/hooks/usePersistedState";
import { fetchAnimeInfo } from "@/lib/anilist";
import { airedCount, justAired, mergeInfo } from "@/lib/anime";
import { getSetting, setSetting } from "@/lib/db";
import { notify } from "@/lib/notify";
import { removeById } from "@/lib/removeById";
import { claimReminders } from "@/lib/shownReminders";
import type { AnimeInfo, AnimeInfoBook, AnimeShow, AnimeState } from "@/types/anime";

const INFO_KEY = "anime.info";
const CHECK_MS = 60_000;
const MAX_AGE_MS = 30 * 60_000;
/** AniList needs a moment before it lists the episode after one that aired */
const AIRED_RETRY_MS = 5 * 60_000;

/** Followed shows (synced) and their air dates (kept for offline use). */
export function useAnimeShows() {
  const { state, settled, update } = usePersistedState<AnimeState>({
    fileName: "anime.json",
    createInitial: () => ({ version: 1, updatedAt: 0, shows: [] }),
    isValid: (s) => s.version === 1 && Array.isArray(s.shows),
  });
  const { show: toast } = useToast();
  const [book, setBook] = useState<AnimeInfoBook | null>(null);
  const [failed, setFailed] = useState(false);
  const bookRef = useRef<AnimeInfoBook>({});
  const fetchedAtRef = useRef(0);

  const learn = useCallback((fresh: AnimeInfoBook) => {
    const now = Date.now();
    const next = { ...bookRef.current };
    for (const [id, info] of Object.entries(fresh)) {
      next[id] = mergeInfo(next[id], info, now);
    }
    bookRef.current = next;
    setBook(next);
    void setSetting(INFO_KEY, next);
  }, []);

  useEffect(() => {
    void getSetting<AnimeInfoBook>(INFO_KEY, {}).then((saved) => {
      bookRef.current = { ...saved, ...bookRef.current };
      setBook(bookRef.current);
    });
  }, []);

  const ids = useMemo(
    () => state.shows.map((s) => s.id).sort().join(","),
    [state.shows],
  );
  const ready = settled && book !== null;

  const showsRef = useRef(state.shows);
  useEffect(() => {
    showsRef.current = state.shows;
  });

  useEffect(() => {
    if (!ready || !ids) return;
    const list = ids.split(",");
    let busy = false;

    const announce = async () => {
      const due = justAired(showsRef.current, bookRef.current, Date.now());
      if (due.length === 0) return;
      for (const { key, show, episode } of await claimReminders(due)) {
        const detail = `Episode ${episode} is out`;
        toast({ key, message: show.title, detail });
        void notify(show.title, detail);
      }
    };
    const refresh = async () => {
      const now = Date.now();
      const age = now - fetchedAtRef.current;
      const missing = list.some((id) => !bookRef.current[id]);
      const aired = list.some((id) => {
        const next = bookRef.current[id]?.next;
        return next && next.airingAt * 1000 <= now;
      });
      if (busy || document.visibilityState === "hidden") return;
      if (age < (aired ? AIRED_RETRY_MS : MAX_AGE_MS) && !(missing && age > CHECK_MS / 2)) return;
      busy = true;
      try {
        learn(await fetchAnimeInfo(list));
        setFailed(false);
      } catch {
        // Tried again on the next check
        setFailed(true);
      } finally {
        fetchedAtRef.current = Date.now();
        busy = false;
      }
    };
    const check = () =>
      void announce()
        .then(refresh)
        .catch((err) => console.warn("[anime]", err));
    const retry = () => {
      fetchedAtRef.current = 0;
      check();
    };

    check();
    const timer = window.setInterval(check, CHECK_MS);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("online", retry);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("online", retry);
    };
  }, [ready, ids, learn, toast]);

  const follow = useCallback(
    (show: AnimeShow, info?: AnimeInfo) => {
      if (info) learn({ [show.id]: info });
      // Joining a running season: only new episodes count as unwatched
      const seen =
        info?.status === "RELEASING" ? airedCount(info, Date.now()) : 0;
      update((prev) =>
        prev.shows.some((s) => s.id === show.id)
          ? prev
          : {
              ...prev,
              shows: [...prev.shows, { ...show, seen, addedAt: Date.now() }],
            },
      );
    },
    [learn, update],
  );

  const unfollow = useCallback(
    (id: string) => {
      const { removed, restore } = removeById(showsRef.current, id);
      if (!removed) return;
      update((prev) => ({ ...prev, shows: prev.shows.filter((s) => s.id !== id) }));
      toast({
        key: "undo",
        message: `Stopped following ${removed.title}`,
        durationMs: 8_000,
        action: {
          label: "Undo",
          run: () => update((prev) => ({ ...prev, shows: restore(prev.shows) })),
        },
      });
    },
    [toast, update],
  );

  const setSeen = useCallback(
    (id: string, seen: number) =>
      update((prev) => ({
        ...prev,
        shows: prev.shows.map((s) =>
          s.id === id ? { ...s, seen: Math.max(0, seen) } : s,
        ),
      })),
    [update],
  );

  return {
    shows: state.shows,
    book: book ?? {},
    settled,
    failed,
    follow,
    unfollow,
    setSeen,
  };
}

export type AnimeShows = ReturnType<typeof useAnimeShows>;
