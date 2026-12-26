import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CalendarClock, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { formatCurrency, formatDueDay } from "@/lib/budget";
import type { BudgetCategory, RecurringBill } from "@/types/budget";

interface RecurringBillsCardProps {
  bills: RecurringBill[];
  categories: BudgetCategory[];
  onToggleBill: (id: string) => void;
  onAddBill: (bill: Omit<RecurringBill, "id" | "active">) => void;
  onDeleteBill: (id: string) => void;
}

export function RecurringBillsCard({
  bills,
  categories,
  onToggleBill,
  onAddBill,
  onDeleteBill,
}: RecurringBillsCardProps) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDay, setDueDay] = useState("1");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsedAmt = Number.parseFloat(amount);
    if (!name.trim() || !Number.isFinite(parsedAmt) || parsedAmt <= 0) return;

    onAddBill({
      name: name.trim(),
      amount: Math.round(parsedAmt * 100) / 100,
      dueDay: Math.min(31, Math.max(1, Number.parseInt(dueDay, 10) || 1)),
      categoryId: categoryId || categories[0]?.id || "general",
    });

    setName("");
    setAmount("");
    setDueDay("1");
    setAdding(false);
  }

  const activeTotal = bills
    .filter((b) => b.active)
    .reduce((sum, b) => sum + b.amount, 0);

  return (
    <section
      className="rounded-2xl border border-white/[0.08] p-5"
      style={{ backgroundColor: "var(--bg-card)" }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[14px] font-semibold tracking-tight text-[#ececea]">
            Recurring Bills
          </h2>
          <p className="text-[11px] text-ink-muted">
            {formatCurrency(activeTotal, true)} auto-deducted each month
          </p>
        </div>

        <Button
          variant="outline"
          size="xs"
          onClick={() => setAdding((v) => !v)}
          className="gap-1 border-white/[0.1] bg-white/[0.04] text-[#ececea] hover:bg-white/[0.09]"
        >
          {adding ? <X className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
          {adding ? "Cancel" : "Add bill"}
        </Button>
      </div>

      <AnimatePresence initial={false}>
        {adding && (
          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div
              className="mt-4 space-y-2.5 rounded-xl border border-white/[0.09] p-3"
              style={{ backgroundColor: "var(--bg-sidebar)" }}
            >
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Bill name (e.g. iCloud+, Rent)"
                aria-label="Bill name"
                className="w-full rounded-lg border border-white/[0.09] bg-white/[0.03] px-2.5 py-1.5 text-[12px] text-[#ececea] placeholder:text-ink-muted focus:border-white/[0.2] focus:outline-none"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  required
                  min="0.01"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="$ Amount"
                  inputMode="decimal"
                  aria-label="Amount in dollars"
                  className="rounded-lg border border-white/[0.09] bg-white/[0.03] px-2.5 py-1.5 font-mono text-[12px] text-[#ececea] focus:border-white/[0.2] focus:outline-none"
                />
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={dueDay}
                  onChange={(e) => setDueDay(e.target.value)}
                  placeholder="Day"
                  inputMode="numeric"
                  aria-label="Due day of the month"
                  title="Due day of month (1-31)"
                  className="rounded-lg border border-white/[0.09] bg-white/[0.03] px-2.5 py-1.5 font-mono text-[12px] text-[#ececea] focus:border-white/[0.2] focus:outline-none"
                />
                <select
                  value={categoryId || categories[0]?.id || ""}
                  onChange={(e) => setCategoryId(e.target.value)}
                  aria-label="Category"
                  className="rounded-lg border border-white/[0.09] bg-card px-2 py-1.5 text-[12px] text-[#ececea] focus:border-white/[0.2] focus:outline-none"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end">
                <Button
                  type="submit"
                  size="xs"
                  className="border-transparent text-[#141414]"
                  style={{ backgroundColor: "var(--ws-accent)" }}
                >
                  Add recurring bill
                </Button>
              </div>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      <div className="mt-4 space-y-2">
        {bills.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/[0.1] px-4 py-6 text-center text-[12px] text-ink-muted">
            No recurring bills yet. Add rent, utilities, or subscriptions to
            auto-deduct them from Safe to Spend.
          </div>
        ) : (
          bills.map((bill) => {
            const cat = categories.find((c) => c.id === bill.categoryId);

            return (
              <div
                key={bill.id}
                className={`group flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] px-3 py-2.5 transition-opacity ${
                  bill.active
                    ? "bg-white/[0.025]"
                    : "bg-white/[0.01] opacity-55"
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.07]"
                    style={{ backgroundColor: "var(--bg-sidebar)" }}
                  >
                    <CalendarClock
                      className="h-3.5 w-3.5"
                      style={{ color: cat?.color ?? "#d4a574" }}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-medium text-[#ececea]">
                      {bill.name}
                    </div>
                    <div className="truncate text-[10px] text-ink-muted">
                      Due {formatDueDay(bill.dueDay)}
                      {cat ? ` · ${cat.name}` : ""}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2.5">
                  <span className="font-mono text-[13px] font-medium text-[#ececea]">
                    {formatCurrency(bill.amount, bill.amount % 1 !== 0)}
                  </span>
                  <Switch
                    checked={bill.active}
                    onCheckedChange={() => onToggleBill(bill.id)}
                    aria-label={`Toggle auto-deduct for ${bill.name}`}
                  />
                  <button
                    type="button"
                    onClick={() => onDeleteBill(bill.id)}
                    aria-label={`Delete ${bill.name}`}
                    className="rounded p-1.5 text-ink-muted reveal-on-hover transition-all hover:bg-red-500/15 hover:text-red-300"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
