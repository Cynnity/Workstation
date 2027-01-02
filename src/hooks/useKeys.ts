import { useEffect, useRef } from "react";

/** Keyboard shortcuts of the screen that calls it. Not while typing, or when a pop-up is open. */
export function useKeys(keys: Record<string, (() => void) | undefined>): void {
  const latest = useRef(keys);
  useEffect(() => {
    latest.current = keys;
  });
  useEffect(() => {
    function press(e: KeyboardEvent) {
      const run = latest.current[e.key];
      if (!run || e.repeat || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const at = e.target instanceof Element ? e.target : null;
      if (at?.closest("input, textarea, select, [contenteditable], [role=dialog]")) return;
      // A focused button already answers to these itself
      if ((e.key === "Enter" || e.key === " ") && at?.closest("button, a, summary")) return;
      e.preventDefault();
      run();
    }
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, []);
}
