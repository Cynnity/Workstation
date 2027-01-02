import { useTripPlace } from "./tripPlaceContext";
import { useState } from "react";
import { Check, Library, Plus, RotateCcw, ShoppingBag } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { FIELD, LABEL } from "@/components/formStyles";
import { useToast } from "@/components/ToastProvider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getTodayDateKey } from "@/config/widgets";
import type { useTrip } from "@/hooks/useTrip";
import type { Shelf } from "@/hooks/useShelf";
import { useShoppingPhotos, type Shopping } from "@/hooks/useShopping";
import { isOnShelf } from "@/lib/shelf";
import { byStore, expectedJpy, purchaseExpense, shoppingFor, shoppingSummary, storeKey } from "@/lib/shopping";
import { budgetRows } from "@/lib/tripBudget";
import { expenseYen } from "@/lib/tripExpenses";
import { formatDay } from "@/lib/when";
import type { ShoppingItem } from "@/types/shopping";
import { PutOnShelfDialog } from "@/components/shelf/PutOnShelfDialog";
import type { TripExpense } from "@/types/trip";
import { ShoppingItemDialog } from "./ShoppingItemDialog";

interface ShoppingListProps {
  shopping: Shopping;
  trip: ReturnType<typeof useTrip>;
  tripId: string;
  shelf: Shelf;
}

export function ShoppingList({ shopping, trip, tripId, shelf }: ShoppingListProps) {
  const { place, rate, money, inUsd } = useTripPlace();
  const items = shoppingFor(shopping.items, tripId);
  const { expenses, categoryBudgets, days } = trip.state;
  const dollars = (jpy: number) => `$${(jpy / rate).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const { show } = useToast();
  const photos = useShoppingPhotos(items);
  /** Null closes the pop-up, "new" starts an empty one */
  const [editing, setEditing] = useState<ShoppingItem | "new" | null>(null);
  const [buying, setBuying] = useState<ShoppingItem | null>(null);
  const [viewing, setViewing] = useState<ShoppingItem | null>(null);
  const [shelving, setShelving] = useState<{ item: ShoppingItem; expense: TripExpense } | null>(null);
  const [pickedStore, setPickedStore] = useState<string | null>(null);

  const { toBuy, bought, totalJpy, unpriced } = shoppingSummary(items, expenses);
  const stores = byStore(toBuy);
  // The picked store may be done, or renamed on another device
  const store = stores.some((s) => s.key === pickedStore) ? pickedStore : null;
  const shown = store === null ? stores : stores.filter((s) => s.key === store);
  const budget = budgetRows(categoryBudgets ?? {}, expenses, rate).find((r) => r.group === "Shopping")!;
  const leftAfter = budget.left - totalJpy / rate;

  function buy(item: ShoppingItem, paidJpy: number) {
    const date = getTodayDateKey();
    const expense = purchaseExpense(item, paidJpy, date, days.find((d) => d.date === date)?.id, place.currency);
    trip.logExpense(expense);
    show({
      key: "undo",
      message: `Bought ${item.name}`,
      detail: `${money(expense.amountJpy)} added to your trip expenses`,
      durationMs: 8_000,
      action: { label: "Undo", run: () => trip.removeExpense(expense.id) },
    });
  }

  const photoButton = (item: ShoppingItem) =>
    item.photo && photos[item.photo] ? (
      <button
        type="button"
        onClick={() => setViewing(item)}
        aria-label={`Photo of ${item.name}`}
        className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-line/[0.08]"
      >
        <img src={photos[item.photo]} alt="" className="h-full w-full object-cover" />
      </button>
    ) : null;

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-line/[0.08] bg-card p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <dl className="grid min-w-0 flex-1 grid-cols-2 gap-3">
            <div>
              <dt className="text-[12px] text-ink-soft">Still to buy</dt>
              <dd className="mt-0.5 text-[20px] leading-tight font-semibold text-ink tabular-nums">{money(totalJpy)}</dd>
              {inUsd(totalJpy) && <dd className="text-[12px] text-ink-soft tabular-nums">about {inUsd(totalJpy)}</dd>}
            </div>
            <div>
              <dt className="text-[12px] text-ink-soft">Shopping budget</dt>
              {budget.limit === undefined ? (
                <dd className="mt-0.5 text-[12px] text-ink-soft">Not set yet. Add one in the trip’s Budget.</dd>
              ) : (
                <>
                  <dd className={`mt-0.5 text-[20px] leading-tight font-semibold tabular-nums ${budget.left < 0 ? "text-danger" : "text-ink"}`}>
                    {dollars(Math.abs(budget.left) * rate)}
                  </dd>
                  <dd className="text-[12px] text-ink-soft">{budget.left < 0 ? "over" : "left"}</dd>
                </>
              )}
            </div>
          </dl>
          {items.length > 0 && (
            <Button variant="accent" onClick={() => setEditing("new")}>
              <Plus className="h-4 w-4" />
              Add
            </Button>
          )}
        </div>
        {budget.limit !== undefined && totalJpy > 0 && leftAfter < 0 && (
          <p className="mt-3 text-[12.5px] text-danger">
            This list costs {dollars(-leftAfter * rate)} more than you have left for shopping.
          </p>
        )}
        {unpriced > 0 && (
          <p className="mt-3 text-[12px] text-ink-soft">
            {unpriced === 1 ? "1 item has" : `${unpriced} items have`} no price yet, so the total will be higher.
          </p>
        )}
      </section>

      {items.length === 0 && (
        <section className="rounded-2xl border border-line/[0.08] bg-card">
          <EmptyState
            icon={ShoppingBag}
            title="Nothing on your list yet"
            hint="Add what you want to bring home, with the price and the store. It works without internet."
          >
            <Button variant="accent" onClick={() => setEditing("new")}>
              <Plus className="h-4 w-4" />
              Add an item
            </Button>
          </EmptyState>
        </section>
      )}

      {stores.length > 1 && (
        <div role="group" aria-label="Show one store" className="flex flex-wrap gap-1.5">
          {[{ key: null, store: "All", items: toBuy }, ...stores].map((s) => (
            <button
              key={s.key ?? "all"}
              type="button"
              aria-pressed={store === s.key}
              onClick={() => setPickedStore(s.key)}
              className={`max-w-full truncate rounded-full border px-3 py-1 text-[12px] font-medium transition-colors pointer-coarse:py-2 ${
                store === s.key
                  ? "border-transparent bg-[var(--ws-accent)] text-on-accent"
                  : "border-line/[0.08] bg-line/[0.03] text-ink-soft hover:text-ink"
              }`}
            >
              {s.store || "Any store"} ({s.items.length})
            </button>
          ))}
        </div>
      )}

      {shown.map((group) => (
        <section key={group.key} className="rounded-2xl border border-line/[0.08] bg-card px-4 pt-3 pb-1 sm:px-5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="min-w-0 text-[14px] font-semibold break-words text-ink">{group.store || "Any store"}</h2>
            <span className="shrink-0 text-[12px] text-ink-soft tabular-nums">
              {money(group.items.reduce((sum, i) => sum + expectedJpy(i), 0))}
            </span>
          </div>
          <ul className="divide-y divide-line/[0.06]">
            {group.items.map((item) => (
              <li key={item.id} className="flex items-center gap-3 py-2.5">
                {photoButton(item)}
                <button
                  type="button"
                  onClick={() => setEditing(item)}
                  aria-label={`Edit ${item.name}`}
                  className="min-h-10 min-w-0 flex-1 text-left"
                >
                  <span className="block text-[14px] font-medium break-words text-ink">
                    {item.name}
                    {item.quantity > 1 && <span className="text-ink-soft"> ×{item.quantity}</span>}
                  </span>
                  <span className="block text-[12px] text-ink-soft tabular-nums">
                    {item.priceJpy === undefined
                      ? "No price yet"
                      : [money(expectedJpy(item)), inUsd(expectedJpy(item))].filter(Boolean).join(" · about ")}
                  </span>
                  {item.notes && <span className="mt-0.5 line-clamp-2 block text-[12px] text-ink-muted">{item.notes}</span>}
                </button>
                <Button variant="outline" size="sm" onClick={() => setBuying(item)} aria-label={`Bought ${item.name}`}>
                  <Check className="h-3.5 w-3.5" />
                  Bought it
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {bought.length > 0 && (
        <section className="rounded-2xl border border-line/[0.08] bg-card px-4 pt-3 pb-1 sm:px-5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[14px] font-semibold text-ink">Bought ({bought.length})</h2>
            <span className="text-[12px] text-ink-soft tabular-nums">
              {money(bought.reduce((sum, b) => sum + expenseYen(b.expense, rate), 0))}
            </span>
          </div>
          <ul className="divide-y divide-line/[0.06]">
            {bought.map(({ item, expense }) => (
              <li key={item.id} className="flex items-center gap-3 py-2.5">
                {photoButton(item)}
                <button
                  type="button"
                  onClick={() => setEditing(item)}
                  aria-label={`Edit ${item.name}`}
                  className="min-h-10 min-w-0 flex-1 text-left"
                >
                  <span className="block text-[14px] break-words text-ink-soft">{item.name}</span>
                  <span className="block text-[12px] text-ink-muted tabular-nums">
                    {money(expenseYen(expense, rate))}
                    {expense.date && ` · ${formatDay(expense.date)}`}
                  </span>
                </button>
                <div className="flex shrink-0 flex-col items-stretch gap-1 sm:flex-row sm:items-center">
                  {isOnShelf(shelf.state, item) ? (
                    <span className="inline-flex items-center justify-center gap-1 px-2 text-[12px] text-good">
                      <Check aria-hidden className="h-3.5 w-3.5" />
                      On your shelf
                    </span>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShelving({ item, expense })}
                      aria-label={`Put ${item.name} on shelf`}
                    >
                      <Library className="h-3.5 w-3.5" />
                      Put on shelf
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => trip.removeExpense(expense.id)}
                    aria-label={`Put ${item.name} back on the list`}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Put back
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {editing && (
        <ShoppingItemDialog
          item={editing === "new" ? null : editing}
          photo={editing !== "new" && editing.photo ? photos[editing.photo] : undefined}
          startStore={store === null ? "" : shown[0].store}
          stores={[...new Map(items.map((i) => [storeKey(i.store), i.store.trim()])).values()].filter(Boolean)}
          onSave={(input) => shopping.save(place.japan && tripId === "japan" ? input : { ...input, tripId })}
          onDelete={shopping.remove}
          onClose={() => setEditing(null)}
        />
      )}
      {buying && (
        <BuyDialog
          item={buying}
          expected={expectedJpy(buying)}
          onBuy={(paid) => buy(buying, paid)}
          onClose={() => setBuying(null)}
        />
      )}
      {shelving && (
        <PutOnShelfDialog
          item={shelving.item}
          // The shelf knows yen and dollars
          expense={
            place.japan || shelving.expense.amountUsd !== undefined
              ? shelving.expense
              : { ...shelving.expense, amountUsd: Math.round((shelving.expense.amountJpy / rate) * 100) / 100 }
          }
          japanese={place.japan}
          photo={shelving.item.photo && photos[shelving.item.photo]}
          shelf={shelf}
          onClose={() => setShelving(null)}
        />
      )}
      {viewing?.photo && (
        <Dialog open onOpenChange={(open) => !open && setViewing(null)}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="break-words">{viewing.name}</DialogTitle>
              <DialogDescription className="text-ink-soft">{viewing.store || "Any store"}</DialogDescription>
            </DialogHeader>
            <img src={photos[viewing.photo]} alt={viewing.name} className="mx-auto max-h-[60dvh] max-w-full rounded-xl object-contain" />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function BuyDialog({
  item,
  expected,
  onBuy,
  onClose,
}: {
  item: ShoppingItem;
  expected: number;
  onBuy: (paidJpy: number) => void;
  onClose: () => void;
}) {
  const [paid, setPaid] = useState(item.priceJpy === undefined ? "" : String(expected));
  const { word, cents, inUsd } = useTripPlace();
  const amount = Number(paid);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="break-words">Bought {item.name}</DialogTitle>
          <DialogDescription className="text-ink-soft">It’s added to your trip expenses as Shopping.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            onBuy(amount);
            onClose();
          }}
        >
          <label className="block">
            <span className={LABEL}>{item.quantity > 1 ? `Paid for all ${item.quantity}, in ${word}` : `Price you paid, in ${word}`}</span>
            <input
              type="number"
              inputMode={cents ? "decimal" : "numeric"}
              required
              min={0}
              step={cents ? "any" : 1}
              autoFocus
              value={paid}
              onChange={(e) => setPaid(e.target.value)}
              className={`${FIELD} text-[16px]`}
            />
            <span className="mt-1 block text-[12px] text-ink-soft">{amount > 0 && inUsd(amount) ? `About ${inUsd(amount)}` : "\u00a0"}</span>
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="accent" type="submit">
              Log purchase
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
