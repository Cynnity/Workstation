import { useState } from "react";
import { Hourglass, X } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { FIELD, LABEL } from "@/components/trip/formStyles";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Countdowns } from "@/hooks/useCountdowns";
import { useTodayKey } from "@/hooks/useNow";
import { upcomingCountdowns } from "@/lib/life";
import { formatDay } from "@/lib/when";
import type { Countdown } from "@/types/life";

export function CountdownDialog({
  countdowns,
  automatic,
  onClose,
}: {
  countdowns: Countdowns;
  /** Added by the app itself, such as the trip */
  automatic: Countdown[];
  onClose: () => void;
}) {
  const today = useTodayKey();
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [yearly, setYearly] = useState(false);
  const own = new Set(countdowns.items.map((i) => i.id));
  const list = upcomingCountdowns([...countdowns.items, ...automatic], today);
  const past = countdowns.items.filter((i) => !i.yearly && i.date < today);

  function add(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !date) return;
    countdowns.add({ title: title.trim(), date, yearly });
    setTitle("");
    setDate("");
    setYearly(false);
  }

  const removeButton = (item: Countdown) => (
    <button
      type="button"
      onClick={() => countdowns.remove(item.id)}
      aria-label={`Delete ${item.title}`}
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-soft hover:bg-line/[0.06] hover:text-ink"
    >
      <X className="h-4 w-4" />
    </button>
  );

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="grid-cols-1 border-line/[0.1] bg-sidebar text-ink sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg">Countdowns</DialogTitle>
          <DialogDescription className="text-ink-soft">
            The closest one shows biggest on Home.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={add} className="space-y-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_10rem]">
            <div>
              <label htmlFor="count-title" className={LABEL}>
                What
              </label>
              <input
                id="count-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Mum’s birthday"
                maxLength={60}
                className={FIELD}
              />
            </div>
            <div>
              <label htmlFor="count-date" className={LABEL}>
                Date
              </label>
              <input
                id="count-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={FIELD}
              />
            </div>
          </div>
          <div className="flex items-center justify-between gap-3">
            <label className="flex min-h-9 items-center gap-2 text-[13px] text-ink">
              <input
                type="checkbox"
                checked={yearly}
                onChange={(e) => setYearly(e.target.checked)}
                className="h-4 w-4 accent-[var(--ws-accent)]"
              />
              Every year
            </label>
            <Button
              type="submit"
              disabled={!title.trim() || !date || (!yearly && date < today)}
              className="border-transparent bg-[var(--ws-accent)] text-on-accent hover:bg-[var(--ws-accent)] hover:opacity-90"
            >
              Add
            </Button>
          </div>
        </form>

        {list.length + past.length === 0 ? (
          <EmptyState icon={Hourglass} title="Nothing to wait for yet" />
        ) : (
          <ul className="divide-y divide-line/[0.07]">
            {list.map((item) => (
              <li key={item.id} className="flex min-h-12 items-center gap-3">
                <span className="w-12 shrink-0 text-right text-[17px] font-semibold text-ink">
                  {item.daysLeft}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] text-ink">
                    {item.title}
                    {item.years !== undefined && (
                      <span className="text-ink-muted"> · {item.years} years</span>
                    )}
                  </span>
                  <span className="block text-[11px] text-ink-soft">
                    {formatDay(item.next, today)}
                    {!own.has(item.id) && " · from your trip"}
                  </span>
                </span>
                {own.has(item.id) && removeButton(item)}
              </li>
            ))}
            {past.map((item) => (
              <li key={item.id} className="flex min-h-12 items-center gap-3">
                <span className="w-12 shrink-0 text-right text-[12px] text-ink-muted">Past</span>
                <span className="min-w-0 flex-1 truncate text-[13px] text-ink-soft">
                  {item.title} · {formatDay(item.date, today)}
                </span>
                {removeButton(item)}
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
