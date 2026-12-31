import { Bell, Repeat } from "lucide-react";
import { REPEAT_LABELS } from "@/lib/recurrence";
import type { WorkspaceItem } from "@/types/records";
import { formatClock, formatDay } from "@/lib/when";

/** Date, time, and whether the item repeats or has a reminder. */
export function ItemWhen({ item }: { item: WorkspaceItem }) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      {formatDay(item.date)}
      {item.time && ` · ${formatClock(item.time)}`}
      {item.repeat && (
        <Repeat className="h-3 w-3" aria-label={REPEAT_LABELS[item.repeat]} />
      )}
      {item.time && item.remindBefore !== undefined && (
        <Bell className="h-3 w-3" aria-label="Reminder set" />
      )}
    </span>
  );
}
