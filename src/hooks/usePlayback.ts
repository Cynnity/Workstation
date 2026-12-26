import { useCallback, useEffect, useRef, useState } from "react";
import { getPlayback, SpotifyError, type Playback } from "@/lib/spotify";

const POLL_MS = 10_000;
const BREAK_MS = 60_000;
/** Spotify reports the old song for a moment after a command */
const SETTLE_MS = 700;

/** What Spotify is playing on any device, while the widget is on screen. */
export function usePlayback(connected: boolean) {
  const [playback, setPlayback] = useState<Playback | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loadRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    if (!connected) return;
    let stopped = false;
    let timer = 0;
    const load = async () => {
      window.clearTimeout(timer);
      let wait = POLL_MS;
      if (document.visibilityState === "visible") {
        try {
          const now = await getPlayback();
          if (stopped) return;
          setPlayback(now);
          setError(null);
          // Look again right after the song ends
          if (now?.playing) {
            wait = Math.min(wait, Math.max(1_000, now.durationMs - now.progressMs + 500));
          }
        } catch (err) {
          if (stopped) return;
          if (err instanceof SpotifyError && err.status === 429) wait = BREAK_MS;
          setError(
            err instanceof SpotifyError ? err.message : "Offline",
          );
        }
      }
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void load(), wait);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    loadRef.current = load;
    void load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [connected]);

  /** Runs a player command, then shows its effect. */
  const command = useCallback(
    async (run: () => Promise<unknown>, guess?: Partial<Playback>) => {
      if (guess) setPlayback((prev) => prev && { ...prev, ...guess, at: Date.now() });
      try {
        await run();
        window.setTimeout(() => void loadRef.current(), SETTLE_MS);
      } catch (err) {
        await loadRef.current();
        setError(err instanceof Error ? err.message : "Spotify didn’t answer.");
      }
    },
    [],
  );

  return {
    playback: connected ? playback : null,
    error: connected ? error : null,
    command,
  };
}
