import { useTripPlace } from "./tripPlaceContext";
import { useState } from "react";
import { Check, Luggage, Plus, RotateCcw, Trash2 } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { starterPacking } from "@/lib/travel";
import type { TripPackingItem } from "@/types/trip";
import { FIELD } from "@/components/formStyles";

interface PackingListProps {
  items: TripPackingItem[];
  onAdd: (items: Omit<TripPackingItem, "id">[]) => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onReset: () => void;
}

export function PackingList({
  items,
  onAdd,
  onToggle,
  onDelete,
  onReset,
}: PackingListProps) {
  const { place } = useTripPlace();
  const [text, setText] = useState("");
  const [group, setGroup] = useState("");
  const groups = [...new Set(items.map((i) => i.group))];
  const packed = items.filter((i) => i.packed).length;

  if (items.length === 0) {
    return (
      <section className="rounded-2xl border border-line/[0.08] bg-card">
        <EmptyState
          icon={Luggage}
          title="No packing list yet"
          hint={`Start with the usual things for ${place.japan ? "Japan" : "a trip"}, then add and remove what you like.`}
        >
          <Button variant="accent" onClick={() => onAdd(starterPacking(place))}>
            Use the starter list
          </Button>
        </EmptyState>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-line/[0.08] bg-card p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-semibold text-ink">
          {packed === items.length
            ? "All packed"
            : `${packed} of ${items.length} packed`}
        </h2>
        {packed > 0 && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-[12px] text-ink-soft hover:bg-line/[0.06] hover:text-ink"
          >
            <RotateCcw className="h-3 w-3" />
            Untick all
          </button>
        )}
      </div>
      <div className="mt-2 mb-4 h-1.5 overflow-hidden rounded-full bg-line/[0.07]">
        <div
          className="h-full rounded-full bg-[var(--ws-accent)] transition-[width] duration-300"
          style={{ width: `${(packed / items.length) * 100}%` }}
        />
      </div>

      <form
        className="mb-4 flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          onAdd([
            { text: text.trim(), group: group || groups[0], packed: false },
          ]);
          setText("");
        }}
      >
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Add something"
          aria-label="Item to pack"
          className={`${FIELD} min-w-40 flex-1`}
        />
        <select
          value={group || groups[0]}
          onChange={(e) => setGroup(e.target.value)}
          aria-label="Group"
          className={`${FIELD} w-auto!`}
        >
          {groups.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
        <Button type="submit" variant="outline" className="h-9 gap-1.5">
          <Plus className="h-3.5 w-3.5" />
          Add
        </Button>
      </form>

      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
        {groups.map((name) => (
          <div key={name} className="min-w-0">
            <h3 className="mb-1 text-[12px] font-medium text-ink-soft">
              {name}
            </h3>
            <ul>
              {items
                .filter((i) => i.group === name)
                .map((item) => (
                  <li key={item.id} className="group flex items-center">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={item.packed}
                      onClick={() => onToggle(item.id)}
                      className="flex min-h-10 min-w-0 flex-1 items-center gap-2.5 text-left text-[14px]"
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 ${
                          item.packed
                            ? "border-transparent bg-[var(--ws-accent)] text-on-accent"
                            : "border-line/[0.28]"
                        }`}
                      >
                        {item.packed && (
                          <Check className="h-3 w-3" strokeWidth={3} />
                        )}
                      </span>
                      <span
                        className={
                          item.packed
                            ? "text-ink-muted line-through"
                            : "text-ink"
                        }
                      >
                        {item.text}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      aria-label={`Delete ${item.text}`}
                      className="reveal-on-hover flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-opacity hover:bg-red-500/15 hover:text-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
