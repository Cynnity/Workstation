import { Plus } from "lucide-react";
import { useTodayKey } from "@/hooks/useNow";
import { upcomingCountdowns } from "@/lib/life";
import { formatDay } from "@/lib/when";
import type { Countdown } from "@/types/life";

export function CountdownWidget({
  items,
  limit,
  onOpen,
}: {
  items: Countdown[];
  limit: number;
  onOpen: () => void;
}) {
  const today = useTodayKey();
  const [first, ...rest] = upcomingCountdowns(items, today).slice(0, limit);

  if (!first) {
    return (
      <button
        type="button"
        onClick={onOpen}
        className="mt-auto flex items-center gap-2 text-left text-[12px] text-ink-soft hover:text-ink"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-dashed border-line/[0.18]">
          <Plus className="h-4 w-4" />
        </span>
        Count down to a birthday, release or trip
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onOpen}
      title="Edit countdowns"
      className="mt-auto w-full text-left hover:opacity-90"
    >
      <span className="flex items-baseline gap-2">
        <span className="text-3xl font-semibold tracking-tight text-ink">
          {first.daysLeft === 0 ? "Today" : first.daysLeft}
        </span>
        {first.daysLeft > 0 && (
          <span className="text-[12px] text-ink-soft">
            {first.daysLeft === 1 ? "day" : "days"}
          </span>
        )}
      </span>
      <span className="block truncate text-[12px] text-ink">
        {first.title}
        <span className="text-ink-muted"> · {formatDay(first.next, today)}</span>
      </span>
      {rest.map((item) => (
        <span
          key={item.id}
          className="mt-1.5 flex justify-between gap-3 border-t border-line/[0.07] pt-1.5 text-[12px]"
        >
          <span className="truncate text-ink-soft">{item.title}</span>
          <span className="shrink-0 text-ink">
            {item.daysLeft === 0 ? "Today" : `${item.daysLeft}d`}
          </span>
        </span>
      ))}
    </button>
  );
}
