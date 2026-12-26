import { useCallback, useEffect, useRef, useState } from "react";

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

export function useFocusTimer(onComplete?: () => void) {
  const [presetMinutes, setPresetMinutes] = useState<number>(25);
  const [secondsLeft, setSecondsLeft] = useState<number>(25 * 60);
  const [running, setRunning] = useState(false);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          onCompleteRef.current?.();
          return presetMinutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, presetMinutes]);

  const toggle = useCallback(() => {
    setRunning((prev) => !prev);
  }, []);

  const reset = useCallback(() => {
    setRunning(false);
    setSecondsLeft(presetMinutes * 60);
  }, [presetMinutes]);

  const selectPreset = useCallback((minutes: number) => {
    setRunning(false);
    setPresetMinutes(minutes);
    setSecondsLeft(minutes * 60);
  }, []);

  const totalSeconds = presetMinutes * 60;
  const progress = Math.min(1, Math.max(0, 1 - secondsLeft / totalSeconds));
  const isDirty = secondsLeft < totalSeconds;

  return {
    presetMinutes,
    secondsLeft,
    totalSeconds,
    progress,
    running,
    isDirty,
    formatted: formatTime(secondsLeft),
    toggle,
    reset,
    selectPreset,
  };
}
