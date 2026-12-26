import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { getTodayDateKey } from "@/config/widgets";
import type { ModuleSchema, WorkspaceItem } from "@/types/records";

interface CalendarGridProps {
  items: WorkspaceItem[];
  schema: ModuleSchema;
  onSelectItem: (item: WorkspaceItem) => void;
  onCreateOnDate: (date: string) => void;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function CalendarGrid({
  items,
  schema,
  onSelectItem,
  onCreateOnDate,
}: CalendarGridProps) {
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  const todayKey = getTodayDateKey();

  const { label, cells } = useMemo(() => {
    const first = new Date(cursor.year, cursor.month, 1);
    const startWeekday = first.getDay();
    const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
    const monthLabel = first.toLocaleDateString(undefined, {
      month: "long",
      year: "numeric",
    });

    const gridCells: { dateKey: string; day: number; inMonth: boolean }[] = [];
    for (let i = startWeekday - 1; i >= 0; i--) {
      const d = new Date(cursor.year, cursor.month, -i);
      gridCells.push({
        dateKey: getTodayDateKey(d),
        day: d.getDate(),
        inMonth: false,
      });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(cursor.year, cursor.month, day);
      gridCells.push({
        dateKey: getTodayDateKey(d),
        day,
        inMonth: true,
      });
    }
    while (gridCells.length % 7 !== 0) {
      const d = new Date(
        cursor.year,
        cursor.month,
        daysInMonth + (gridCells.length - startWeekday - daysInMonth + 1),
      );
      gridCells.push({
        dateKey: getTodayDateKey(d),
        day: d.getDate(),
        inMonth: false,
      });
    }

    return { label: monthLabel, cells: gridCells };
  }, [cursor]);

  const itemsByDate = useMemo(() => {
    const map: Record<string, WorkspaceItem[]> = {};
    for (const item of items) {
      (map[item.date] ??= []).push(item);
    }
    return map;
  }, [items]);

  function shift(delta: number) {
    setCursor((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  }

  return (
    <div
      className="overflow-hidden rounded-2xl border border-white/[0.08]"
      style={{ backgroundColor: "var(--bg-card)" }}
    >
      {/* Calendar Header */}
      <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
        <div className="flex items-center gap-2">
          <h3 className="text-[14px] font-semibold tracking-tight text-[#ececea]">
            {label}
          </h3>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => shift(-1)}
            aria-label="Previous month"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-[#a1a19e] hover:bg-white/[0.08] hover:text-[#ececea]"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setCursor({ year: now.getFullYear(), month: now.getMonth() });
            }}
            className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] font-medium text-[#a1a19e] hover:bg-white/[0.08] hover:text-[#ececea]"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => shift(1)}
            aria-label="Next month"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-[#a1a19e] hover:bg-white/[0.08] hover:text-[#ececea]"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable grid on very narrow screens */}
      <div className="overflow-x-auto">
        <div className="min-w-[600px]">
          <div className="grid grid-cols-7 border-b border-white/[0.07]">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="px-2.5 py-2 text-[10px] font-medium tracking-wider text-[#6e6e6b] uppercase"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {cells.map((cell) => {
              const dayItems = itemsByDate[cell.dateKey] ?? [];
              const isToday = cell.dateKey === todayKey;

              return (
                <div
                  key={cell.dateKey}
                  className={`group min-h-[104px] border-r border-b border-white/[0.06] p-1.5 transition-colors last:border-r-0 [&:nth-child(7n)]:border-r-0 ${
                    cell.inMonth ? "bg-transparent" : "bg-black/20 opacity-45"
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between">
                    <span
                      className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 font-mono text-[10px] font-medium ${
                        isToday ? "text-[#141414]" : "text-[#a1a19e]"
                      }`}
                      style={
                        isToday
                          ? { backgroundColor: "var(--ws-accent)" }
                          : undefined
                      }
                    >
                      {cell.day}
                    </span>
                    <button
                      type="button"
                      onClick={() => onCreateOnDate(cell.dateKey)}
                      aria-label={`Add ${schema.singular} on ${cell.dateKey}`}
                      title={`New ${schema.singular}`}
                      className="flex h-5 w-5 items-center justify-center rounded text-[#6e6e6b] opacity-0 transition-opacity group-hover:opacity-100 hover:bg-white/[0.08] hover:text-[#ececea]"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>

                  <div className="space-y-1">
                    {dayItems.slice(0, 3).map((item) => {
                      const dotColor =
                        schema.statusColors[item.status] ?? "var(--ws-accent)";
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSelectItem(item)}
                          className="flex w-full items-center gap-1.5 rounded-md border border-white/[0.07] bg-white/[0.04] px-1.5 py-1 text-left text-[10px] text-[#ececea] transition-colors hover:border-white/[0.16] hover:bg-white/[0.08]"
                        >
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full"
                            style={{ backgroundColor: dotColor }}
                          />
                          <span className="truncate">{item.title}</span>
                        </button>
                      );
                    })}
                    {dayItems.length > 3 && (
                      <div className="px-1 text-[9px] text-[#6e6e6b]">
                        +{dayItems.length - 3} more
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
