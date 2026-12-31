import { useEffect, useReducer } from "react";

/**
 * Redraws the component that calls it every second while `active`. Use it only
 * in the small part that shows the time: in App it would redraw every section.
 */
export function useTicking(active: boolean): void {
  const [, redraw] = useReducer((count: number) => count + 1, 0);
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(redraw, 1000);
    document.addEventListener("visibilitychange", redraw);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", redraw);
    };
  }, [active]);
}
