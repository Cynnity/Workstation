import type { WorkspaceItem } from "@/types/records";

export const REMINDER_OPTIONS = [
  { minutes: 0, label: "At the time" },
  { minutes: 10, label: "10 minutes before" },
  { minutes: 30, label: "30 minutes before" },
  { minutes: 60, label: "1 hour before" },
  { minutes: 1440, label: "1 day before" },
];

/** Reminders missed while the app was closed still show for this long. */
const CATCH_UP_MS = 24 * 3_600_000;

export interface DueReminder {
  /** Changes with the date, time or lead, so a rescheduled task reminds again */
  key: string;
  item: WorkspaceItem;
}

export function reminderAt(item: WorkspaceItem): number | null {
  if (item.remindBefore === undefined || !item.time) return null;
  const due = new Date(`${item.date}T${item.time}:00`).getTime();
  return Number.isNaN(due) ? null : due - item.remindBefore * 60_000;
}

export function dueReminders(items: WorkspaceItem[], now: number): DueReminder[] {
  return items.flatMap((item) => {
    const at = reminderAt(item);
    if (at === null || item.status === "Done") return [];
    if (at > now || at < now - CATCH_UP_MS) return [];
    return [{ key: `${item.id}@${at}`, item }];
  });
}
