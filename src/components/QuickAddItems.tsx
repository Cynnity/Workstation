import {
  Bell,
  BookOpen,
  CalendarPlus,
  JapaneseYen,
  ReceiptText,
  Repeat,
  Wallet,
} from "lucide-react";
import { CommandGroup, CommandItem } from "@/components/ui/command";
import { formatCurrency } from "@/lib/budget";
import type { QuickAddResult, QuickEntry } from "@/lib/quickAdd";
import { REPEAT_LABELS } from "@/lib/recurrence";
import { tripMoney } from "@/lib/tripPlace";
import { formatClock, formatDay } from "@/lib/when";

const PREFIX = "quickadd";

/** Always shown: these are built from the search text itself. */
export function scoreQuickAdd(value: string): number | null {
  return value.startsWith(PREFIX) ? 1 : null;
}

function describe(entry: QuickEntry, categoryOf: (merchant: string) => string) {
  if (entry.kind === "note") {
    return {
      icon: BookOpen,
      title: entry.text,
      detail: "Journal",
      where: "Note",
    };
  }
  if (entry.kind === "expense") {
    const onTrip = entry.currency !== "USD";
    return {
      icon: !onTrip ? ReceiptText : entry.currency === "JPY" ? JapaneseYen : Wallet,
      title: `${entry.merchant} · ${
        onTrip
          ? tripMoney(entry.amount, entry.currency)
          : formatCurrency(entry.amount, true)
      }`,
      detail: onTrip
        ? formatDay(entry.date)
        : `${formatDay(entry.date)} · ${categoryOf(entry.merchant)}`,
      where: onTrip ? "Trip budget" : "Budget",
    };
  }
  return {
    icon: CalendarPlus,
    title: entry.title,
    detail: `${formatDay(entry.date)}${entry.time ? `, ${formatClock(entry.time)}` : ""}`,
    where: "Planner",
  };
}

interface QuickAddItemsProps {
  result: QuickAddResult;
  categoryOf: (merchant: string) => string;
  onAdd: (entry: QuickEntry) => void;
}

export function QuickAddItems({
  result,
  categoryOf,
  onAdd,
}: QuickAddItemsProps) {
  if (result.entries.length === 0) return null;
  return (
    <CommandGroup heading="Add">
      {result.entries.map((entry) => {
        const {
          icon: Icon,
          title,
          detail,
          where,
        } = describe(entry, categoryOf);
        return (
          <CommandItem
            key={entry.kind}
            value={`${PREFIX}-${entry.kind}`}
            onSelect={() => onAdd(entry)}
            className="gap-2.5"
          >
            <Icon className="h-4 w-4 shrink-0 text-[var(--ws-accent)]" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{title}</span>
              <span className="flex flex-wrap items-center gap-1.5 text-[11px] whitespace-nowrap text-ink-muted">
                {detail}
                {entry.kind === "task" && entry.repeat && (
                  <>
                    <Repeat className="size-3!" aria-hidden />
                    {REPEAT_LABELS[entry.repeat]}
                  </>
                )}
                {entry.kind === "task" && entry.remindBefore !== undefined && (
                  <>
                    <Bell className="size-3!" aria-hidden />
                    {entry.remindBefore === 0
                      ? "Reminder"
                      : entry.remindBefore === 1440
                        ? "1 day before"
                        : `${entry.remindBefore} min before`}
                  </>
                )}
              </span>
            </span>
            <span className="shrink-0 text-[11px] text-ink-muted">{where}</span>
          </CommandItem>
        );
      })}
    </CommandGroup>
  );
}
