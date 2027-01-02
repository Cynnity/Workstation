import { useEffect, useRef } from "react";
import { useToast } from "@/components/ToastProvider";
import { getTodayDateKey } from "@/config/widgets";
import { notify } from "@/lib/notify";
import { dueReminders, reminderText } from "@/lib/reminders";
import { claimReminders } from "@/lib/shownReminders";
import type { WorkspaceItem } from "@/types/records";

const CHECK_MS = 20_000;

/** Shows planner reminders while the app is open, and recent missed ones on start. */
export function useReminders(
  items: WorkspaceItem[],
  ready: boolean,
  onOpen: (itemId: string) => void,
) {
  const { show } = useToast();
  const latest = useRef({ items, onOpen });
  useEffect(() => {
    latest.current = { items, onOpen };
  });

  useEffect(() => {
    if (!ready) return;
    const check = async () => {
      const due = dueReminders(latest.current.items, Date.now());
      if (due.length === 0) return;
      for (const { key, item } of await claimReminders(due)) {
        const title = item.title || "Untitled task";
        const detail = reminderText(item, getTodayDateKey());
        show({
          key,
          message: title,
          detail,
          action: { label: "Open", run: () => latest.current.onOpen(item.id) },
        });
        void notify(title, detail);
      }
    };
    const run = () =>
      void check().catch((err) => console.warn("[reminders]", err));
    run();
    const id = window.setInterval(run, CHECK_MS);
    document.addEventListener("visibilitychange", run);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", run);
    };
  }, [ready, show]);
}
