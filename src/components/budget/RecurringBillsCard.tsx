import { inkOf } from "@/lib/utils";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CalendarClock, Pencil, Plus, Trash2, X } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { formatCurrency, formatDueDay } from "@/lib/budget";
import type { BudgetCategory, RecurringBill } from "@/types/budget";

type BillInput = Omit<RecurringBill, "id" | "active">;

const FIELD =
  "w-full min-w-0 rounded-lg border border-line/[0.09] bg-card px-2.5 py-2 text-[13px] text-ink placeholder:text-ink-muted focus:border-line/[0.2] focus:outline-none";
const LABEL = "mb-1 block text-[11px] font-medium text-ink-soft";

interface BillFormProps {
  /** The bill being changed; empty for a new one */
  bill?: RecurringBill;
  categories: BudgetCategory[];
  onSave: (input: BillInput) => void;
  onCancel: () => void;
  onDelete?: () => void;
}

function BillForm({ bill, categories, onSave, onCancel, onDelete }: BillFormProps) {
  const [name, setName] = useState(bill?.name ?? "");
  const [amount, setAmount] = useState(bill ? String(bill.amount) : "");
  const [dueDay, setDueDay] = useState(String(bill?.dueDay ?? 1));
  const [categoryId, setCategoryId] = useState(bill?.categoryId ?? categories[0]?.id ?? "");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsedAmt = Number.parseFloat(amount);
    if (!name.trim() || !Number.isFinite(parsedAmt) || parsedAmt <= 0) return;
    onSave({
      name: name.trim(),
      amount: Math.round(parsedAmt * 100) / 100,
      dueDay: Math.min(31, Math.max(1, Number.parseInt(dueDay, 10) || 1)),
      categoryId: categoryId || "general",
    });
  }

  return (
    <motion.form
      onSubmit={handleSubmit}
      aria-label={bill ? `Edit ${bill.name}` : "New bill"}
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.2 }}
      className="overflow-hidden"
    >
      <div
        className="space-y-2.5 rounded-xl border border-line/[0.09] p-3"
        style={{ backgroundColor: "var(--bg-sidebar)" }}
      >
        <label className="block">
          <span className={LABEL}>Name</span>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. iCloud+, Rent"
            className={FIELD}
          />
        </label>
        <div className="grid grid-cols-2 gap-2.5">
          <label className="block min-w-0">
            <span className={LABEL}>Price per month ($)</span>
            <input
              type="number"
              required
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="9.99"
              inputMode="decimal"
              className={FIELD}
            />
          </label>
          <label className="block min-w-0">
            <span className={LABEL}>Day of the month</span>
            <input
              type="number"
              required
              min={1}
              max={31}
              value={dueDay}
              onChange={(e) => setDueDay(e.target.value)}
              inputMode="numeric"
              className={FIELD}
            />
          </label>
        </div>
        <label className="block">
          <span className={LABEL}>Category</span>
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={FIELD}>
            {/* Its category may since have been deleted */}
            {!categories.some((c) => c.id === categoryId) && <option value={categoryId}>None</option>}
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center justify-end gap-2 pt-1">
          {onDelete && (
            <Button type="button" variant="ghost" onClick={onDelete} className="mr-auto h-9 text-danger">
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </Button>
          )}
          <Button type="button" variant="ghost" onClick={onCancel} className="h-9">
            Cancel
          </Button>
          <Button
            type="submit"
            className="h-9 border-transparent text-on-accent"
            style={{ backgroundColor: "var(--ws-accent)" }}
          >
            {bill ? "Save" : "Add bill"}
          </Button>
        </div>
      </div>
    </motion.form>
  );
}

interface RecurringBillsCardProps {
  bills: RecurringBill[];
  categories: BudgetCategory[];
  onToggleBill: (id: string) => void;
  onAddBill: (bill: BillInput) => void;
  onUpdateBill: (id: string, bill: BillInput) => void;
  onDeleteBill: (id: string) => void;
}

export function RecurringBillsCard({
  bills,
  categories,
  onToggleBill,
  onAddBill,
  onUpdateBill,
  onDeleteBill,
}: RecurringBillsCardProps) {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const activeTotal = bills
    .filter((b) => b.active)
    .reduce((sum, b) => sum + b.amount, 0);

  return (
    <section
      className="rounded-2xl border border-line/[0.08] p-5"
      style={{ backgroundColor: "var(--bg-card)" }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[14px] font-semibold tracking-tight text-ink">
            Recurring Bills
          </h2>
          <p className="text-[11px] text-ink-muted">
            {formatCurrency(activeTotal, true)} auto-deducted each month
          </p>
        </div>

        <Button
          variant="outline"
          size="xs"
          onClick={() => {
            setAdding((v) => !v);
            setEditingId(null);
          }}
          className="gap-1 border-line/[0.1] bg-line/[0.04] text-ink hover:bg-line/[0.09]"
        >
          {adding ? <X className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
          {adding ? "Cancel" : "Add bill"}
        </Button>
      </div>

      <AnimatePresence initial={false}>
        {adding && (
          <div className="mt-4">
            <BillForm
              categories={categories}
              onSave={(input) => {
                onAddBill(input);
                setAdding(false);
              }}
              onCancel={() => setAdding(false)}
            />
          </div>
        )}
      </AnimatePresence>

      <div className="mt-4 space-y-2">
        {bills.length === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title="No recurring bills yet"
            hint="Add rent, utilities or subscriptions and they come off what’s safe to spend."
          />
        ) : (
          bills.map((bill) => {
            const cat = categories.find((c) => c.id === bill.categoryId);

            if (editingId === bill.id) {
              return (
                <BillForm
                  key={bill.id}
                  bill={bill}
                  categories={categories}
                  onSave={(input) => {
                    onUpdateBill(bill.id, input);
                    setEditingId(null);
                  }}
                  onCancel={() => setEditingId(null)}
                  onDelete={() => {
                    onDeleteBill(bill.id);
                    setEditingId(null);
                  }}
                />
              );
            }

            return (
              <div
                key={bill.id}
                className={`flex items-center justify-between gap-3 rounded-xl border border-line/[0.06] px-3 py-2.5 transition-opacity ${
                  bill.active ? "bg-line/[0.025]" : "bg-line/[0.01] opacity-55"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(bill.id);
                    setAdding(false);
                  }}
                  aria-label={`Edit ${bill.name}, ${formatCurrency(bill.amount, true)}, due ${formatDueDay(bill.dueDay)}`}
                  className="flex min-h-9 min-w-0 flex-1 items-center gap-2.5 rounded-lg text-left"
                >
                  <div
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line/[0.07]"
                    style={{ backgroundColor: "var(--bg-sidebar)" }}
                  >
                    <CalendarClock
                      className="h-3.5 w-3.5"
                      style={{ color: inkOf(cat?.color ?? "#d4a574") }}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-medium text-ink">
                      {bill.name}
                    </div>
                    <div className="truncate text-[10px] text-ink-muted">
                      Due {formatDueDay(bill.dueDay)}
                      {cat ? ` · ${cat.name}` : ""}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-[13px] font-medium text-ink">
                    {formatCurrency(bill.amount, bill.amount % 1 !== 0)}
                  </span>
                  <Pencil className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                </button>

                <Switch
                  checked={bill.active}
                  onCheckedChange={() => onToggleBill(bill.id)}
                  aria-label={`Toggle auto-deduct for ${bill.name}`}
                />
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
