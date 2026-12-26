import { useEffect, useRef } from "react";
import { useToast } from "@/components/ToastProvider";
import { db } from "@/lib/db";
import { notify } from "@/lib/notify";
import { dueReminders, type DueReminder } from "@/lib/reminders";
import type { WorkspaceItem } from "@/types/records";

const CHECK_MS = 20_000;
const SHOWN_KEY = "planner.shownReminders";
const MAX_REMEMBERED = 300;

/** Returns the reminders no other window has shown yet, and marks them shown. */
function claim(due: DueReminder[]): Promise<DueReminder[]> {
  return db.transaction("rw", db.settings, async () => {
    const record = await db.settings.get(SHOWN_KEY);
    const shown = (record?.value as string[] | undefined) ?? [];
    const fresh = due.filter((r) => !shown.includes(r.key));
    if (fresh.length > 0) {
      await db.settings.put({
        key: SHOWN_KEY,
        value: [...shown, ...fresh.map((r) => r.key)].slice(-MAX_REMEMBERED),
        updatedAt: Date.now(),
      });
    }
    return fresh;
  });
}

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
      for (const { key, item } of await claim(due)) {
        const title = item.title || "Untitled task";
        const detail = `Due ${item.date} at ${item.time}`;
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
