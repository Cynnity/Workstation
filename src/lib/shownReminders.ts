import { db } from "@/lib/db";

const SHOWN_KEY = "planner.shownReminders";
const MAX_REMEMBERED = 300;

/** Returns the reminders no other window has shown yet, and marks them shown. */
export function claimReminders<T extends { key: string }>(due: T[]): Promise<T[]> {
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
