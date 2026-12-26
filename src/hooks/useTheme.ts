import { useEffect } from "react";
import type { SurfaceStyle } from "@/types/workstation";

const LIGHT_QUERY = "(prefers-color-scheme: light)";

/** Applies the theme to the page, following the device when asked to. */
export function useTheme(surface: SurfaceStyle, ready: boolean) {
  useEffect(() => {
    if (!ready) return; // public/theme.js has already set the last one used
    const media = matchMedia(LIGHT_QUERY);

    function apply() {
      const resolved =
        surface === "system" ? (media.matches ? "light" : "charcoal") : surface;
      const root = document.documentElement;
      root.dataset.surface = resolved;
      root.classList.toggle("dark", resolved !== "light");
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute(
          "content",
          getComputedStyle(root).getPropertyValue("--bg-canvas").trim(),
        );
    }

    apply();
    try {
      localStorage.setItem("ws-theme", surface);
    } catch {
      // Only costs a brief flash at the next launch
    }
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [surface, ready]);
}
