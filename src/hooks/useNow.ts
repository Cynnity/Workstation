import { useEffect, useState } from "react";
import { getTodayDateKey } from "@/config/widgets";

/** Current time, refreshed on an interval and whenever the app is reopened. */
export function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const id = window.setInterval(tick, intervalMs);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [intervalMs]);

  return now;
}

/** Local YYYY-MM-DD that rolls over at midnight; only re-renders on a new day. */
export function useTodayKey(): string {
  const [today, setToday] = useState(() => getTodayDateKey());

  useEffect(() => {
    const tick = () => setToday(getTodayDateKey());
    const id = window.setInterval(tick, 30_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  return today;
}
