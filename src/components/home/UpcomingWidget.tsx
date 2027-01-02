import { Banknote, CircleAlert, Clock, Hourglass, ListTodo } from "lucide-react";
import { useNow, useTodayKey } from "@/hooks/useNow";
import { formatCurrency } from "@/lib/budget";
import { comingUp, pickUpcoming, type UpcomingItem } from "@/lib/upcoming";
import { formatDay } from "@/lib/when";
import type { Countdown } from "@/types/life";
import type { WorkspaceItem } from "@/types/records";
import type { ShiftsState } from "@/types/shifts";

const ICONS = { shift: Clock, task: ListTodo, date: Hourglass, payday: Banknote };

/** The next shifts, tasks, dates and payday in one list. */
export function UpcomingWidget({
  shifts,
  tasks,
  countdowns,
  limit,
  onOpen,
  onSetUpShifts,
}: {
  shifts: ShiftsState;
  tasks: WorkspaceItem[];
  countdowns: Countdown[];
  limit: number;
  onOpen: (item: UpcomingItem) => void;
  onSetUpShifts: () => void;
}) {
  const now = useNow(60_000);
  const today = useTodayKey();
  const items = pickUpcoming(comingUp({ shifts, tasks, countdowns }, now), limit);
  const noShifts = shifts.rules.length === 0 && shifts.added.length === 0;

  return (
    <div className="mt-2 flex flex-1 flex-col">
      {items.length === 0 && <p className="py-3 text-[12.5px] text-ink-soft">Nothing in the next few days. Enjoy it!</p>}
      <ul className="divide-y divide-line/[0.07]">
        {items.map((item) => {
          const Icon = item.late ? CircleAlert : ICONS[item.kind];
          return (
            <li key={item.id}>
              <button type="button" onClick={() => onOpen(item)} className="flex min-h-11 w-full items-center gap-2.5 py-1.5 text-left hover:opacity-80">
                <Icon className={`h-4 w-4 shrink-0 ${item.late ? "text-danger" : item.kind === "shift" ? "text-[var(--ws-accent)]" : "text-ink-muted"}`} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] text-ink">{item.title}</span>
                  {(item.detail || item.amount !== undefined) && (
                    <span className="block truncate text-[11.5px] text-ink-soft">
                      {item.detail ?? `About ${formatCurrency(item.amount!)}`}
                    </span>
                  )}
                </span>
                <span className={`shrink-0 text-[12px] ${item.late ? "text-danger" : "text-ink-soft"}`}>
                  {item.late && "Late · "}
                  {formatDay(item.date, today)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {noShifts && (
        <button type="button" onClick={onSetUpShifts} className="mt-1 min-h-9 text-left text-[12px] text-ink-soft underline underline-offset-2 hover:text-ink">
          Add your shifts to see them here
        </button>
      )}
    </div>
  );
}
