import { useCallback, useEffect, useRef, useState } from "react";
import { useTicking } from "@/hooks/useTicking";
import { secondsUntil } from "@/lib/clock";

export const TIMER_PRESETS = [
  { label: "25m", minutes: 25 },
  { label: "15m", minutes: 15 },
  { label: "5m", minutes: 5 },
] as const;

export function formatTime(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function useFocusTimer(onComplete?: (minutes: number, endedAt: number) => void) {
  const [presetMinutes, setPresetMinutes] = useState<number>(25);
  /** Where the timer stands while it is paused */
  const [secondsLeft, setSecondsLeft] = useState<number>(25 * 60);
  /** Wall-clock deadline while running, so throttled background tabs stay accurate */
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const onCompleteRef = useRef(onComplete);
  const running = endsAt !== null;

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    if (endsAt === null) return;
    let finished = false;
    const tick = () => {
      if (finished) return;
      if (secondsUntil(endsAt) > 0) return;
      finished = true;
      setEndsAt(null);
      setSecondsLeft(presetMinutes * 60);
      onCompleteRef.current?.(presetMinutes, endsAt);
    };
    const id = window.setInterval(tick, 500);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [endsAt, presetMinutes]);

  const toggle = useCallback(() => {
    if (endsAt === null) {
      setEndsAt(Date.now() + secondsLeft * 1000);
    } else {
      setSecondsLeft(Math.max(1, secondsUntil(endsAt)));
      setEndsAt(null);
    }
  }, [endsAt, secondsLeft]);

  const reset = useCallback(() => {
    setEndsAt(null);
    setSecondsLeft(presetMinutes * 60);
  }, [presetMinutes]);

  const selectPreset = useCallback((minutes: number) => {
    setEndsAt(null);
    setPresetMinutes(minutes);
    setSecondsLeft(minutes * 60);
  }, []);

  const start = useCallback((minutes: number) => {
    setPresetMinutes(minutes);
    setSecondsLeft(minutes * 60);
    setEndsAt(Date.now() + minutes * 60_000);
  }, []);

  const totalSeconds = presetMinutes * 60;
  const isDirty = running || secondsLeft < totalSeconds;

  return {
    presetMinutes,
    secondsLeft,
    totalSeconds,
    endsAt,
    running,
    isDirty,
    toggle,
    reset,
    selectPreset,
    /** Begins right away with this length */
    start,
  };
}

export type FocusTimer = ReturnType<typeof useFocusTimer>;

/** The time to show. Redraws only the component that calls it, every second. */
export function useFocusClock({ endsAt, secondsLeft, totalSeconds }: FocusTimer) {
  useTicking(endsAt !== null);
  const left = endsAt === null ? secondsLeft : secondsUntil(endsAt);
  return {
    formatted: formatTime(left),
    progress: Math.min(1, Math.max(0, 1 - left / totalSeconds)),
  };
}
