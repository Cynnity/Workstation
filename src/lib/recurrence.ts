import { isDeadline } from "@/lib/dayPlan";
import { withLocalWhen, withMovedDue } from "@/lib/dueTime";
import type { RepeatRule, WorkspaceItem } from "@/types/records";

export const REPEAT_LABELS: Record<RepeatRule, string> = {
  daily: "Every day",
  weekdays: "Weekdays",
  weekly: "Every week",
  monthly: "Every month",
};

const DONE = "Done";
const TO_DO = "To Do";

function shiftDate(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Same day next month, or that month's last day if it is shorter. */
function shiftMonth(date: string, day: number): string {
  const [y, m] = date.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(day, lastDay)))
    .toISOString()
    .slice(0, 10);
}

/**
 * First occurrence after both the task's own date and today, so finishing an
 * overdue task doesn't bring back the days that were missed.
 */
export function nextOccurrence(
  date: string,
  rule: RepeatRule,
  today: string,
  monthDay = Number(date.slice(8)),
): string {
  let next = date;
  do {
    next = rule === "monthly"
      ? shiftMonth(next, monthDay)
      : shiftDate(next, rule === "weekly" ? 7 : 1);
  } while (next <= today || (rule === "weekdays" && isWeekend(next)));
  return next;
}

function isWeekend(date: string): boolean {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return day === 0 || day === 6;
}

/** A shorter month moves the date, so the intended day is kept separately. */
function intendedMonthDay(item: WorkspaceItem): number {
  const day = Number(item.date.slice(8));
  const isLastDay = shiftDate(item.date, 1).endsWith("-01");
  return isLastDay ? Math.max(day, item.repeatDay ?? 0) : day;
}

export interface RepeatChange {
  items: WorkspaceItem[];
  /** The task this change created */
  created?: WorkspaceItem;
  /** An untouched next task that was withdrawn again */
  withdrawnId?: string;
}

/**
 * Applies a patch to one task. Finishing a repeating task adds the next one,
 * and reopening it takes that one away unless it has been changed.
 */
export function patchTask(
  items: WorkspaceItem[],
  id: string,
  patch: Partial<WorkspaceItem>,
  today: string,
  now = Date.now(),
): RepeatChange {
  const stored = items.find((item) => item.id === id);
  if (!stored) return { items };
  const before = withLocalWhen(stored);
  const after = withMovedDue({ ...before, ...patch, updatedAt: now }, before);
  // A time you type in counts, not the one it was planned for before
  const retimed = "time" in patch || ("date" in patch && before.time);
  if (retimed && !("plannedAt" in patch) && !isDeadline(before)) delete after.plannedAt;
  const replace = (next: WorkspaceItem) =>
    items.map((item) => (item.id === id ? next : item));

  if (before.status !== DONE && after.status === DONE && after.repeat) {
    const monthDay = intendedMonthDay(after);
    const date = nextOccurrence(after.date, after.repeat, today, monthDay);
    const seriesId = after.seriesId ?? after.id;
    // The same id on every device, so finishing it on two adds just one task
    const nextId = `${seriesId}-${date.replace(/-/g, "")}`;
    const list = replace({ ...after, nextId });
    if (items.some((item) => item.id === nextId)) return { items: list };

    const next: WorkspaceItem = {
      ...after,
      id: nextId,
      pageId: nextId,
      seriesId,
      date,
      repeatDay: after.repeat === "monthly" ? monthDay : undefined,
      status: TO_DO,
    };
    const created = withMovedDue(next, after);
    delete created.nextId;
    delete created.plannedAt;
    return { items: [created, ...list], created };
  }

  if (before.status === DONE && after.status !== DONE && before.nextId) {
    const next = items.find((item) => item.id === before.nextId);
    const untouched =
      next?.status === TO_DO &&
      next.title === before.title &&
      next.excerpt === before.excerpt;
    delete after.nextId;
    if (next && untouched) {
      return {
        items: replace(after).filter((item) => item.id !== next.id),
        withdrawnId: next.id,
      };
    }
  }
  return { items: replace(after) };
}

/** Carries a checklist over to the next task with every box unticked. */
export function resetChecklist(markdown: string): string {
  return markdown.replace(/^(\s*[-*+] )\[[xX]\]/gm, "$1[ ]");
}
