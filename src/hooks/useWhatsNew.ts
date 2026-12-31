import { useCallback, useEffect, useState } from "react";
import { useToast } from "@/components/ToastProvider";
import { APP_VERSION } from "@/config/changelog";

const SEEN_KEY = "ws-seen-version";

/** True on the first launch of a new version, but not on the first launch ever. */
function wasUpdated(): boolean {
  try {
    const seen = localStorage.getItem(SEEN_KEY);
    // Versions before 1.0.0 didn't save theirs, but they did save the theme
    const usedBefore = seen !== null || localStorage.getItem("ws-theme") !== null;
    return usedBefore && seen !== APP_VERSION;
  } catch {
    return false;
  }
}

function markSeen(): void {
  try {
    localStorage.setItem(SEEN_KEY, APP_VERSION);
  } catch {
    // Without storage it can't be remembered, and wasUpdated stays false
  }
}

/** The What's new pop-up, and one message about it after an update. */
export function useWhatsNew(ready: boolean) {
  const { show } = useToast();
  // Read before useTheme saves the theme for the first time
  const [updated] = useState(wasUpdated);
  const [open, setOpen] = useState(false);
  const openIt = useCallback(() => setOpen(true), []);

  useEffect(() => {
    if (!ready) return;
    markSeen();
    if (!updated) return;
    show({
      key: "whats-new",
      message: `Updated to ${APP_VERSION}`,
      action: { label: "What’s new", run: openIt },
      durationMs: 12_000,
    });
  }, [ready, updated, show, openIt]);

  return { open, openIt, close: useCallback(() => setOpen(false), []) };
}
