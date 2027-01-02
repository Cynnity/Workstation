import { isDeadline } from "@/lib/dayPlan";
import { dayInText, formatClock } from "@/lib/when";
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

/** Schoolwork reminds you of when it's due, your own tasks of when you planned them. */
const planOf = (item: WorkspaceItem) => (isDeadline(item) ? undefined : item.plannedAt);

export function reminderText(item: WorkspaceItem, today: string): string {
  const planned = planOf(item);
  if (planned) return `Planned for ${dayInText(planned.slice(0, 10), today)}, ${formatClock(planned.slice(11))}`;
  return `Due ${dayInText(item.date, today)}${item.time ? `, ${formatClock(item.time)}` : ""}`;
}

export function reminderAt(item: WorkspaceItem): number | null {
  const planned = planOf(item);
  const start = planned ?? (item.time && `${item.date}T${item.time}`);
  if (item.remindBefore === undefined || !start) return null;
  const due = new Date(`${start}:00`).getTime();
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
