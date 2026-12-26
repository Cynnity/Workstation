import { useEffect, useState } from "react";
import { Check, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getTodayDateKey } from "@/config/widgets";
import type { BudgetCategory, MonthKey } from "@/types/budget";

interface QuickExpenseCardProps {
  categories: BudgetCategory[];
  selectedMonth: MonthKey;
  onAddExpense: (input: {
    amount: number;
    merchant: string;
    categoryId: string;
    date: string;
    note?: string;
  }) => void;
}

export function QuickExpenseCard({
  categories,
  selectedMonth,
  onAddExpense,
}: QuickExpenseCardProps) {
  const defaultDateForMonth = () => {
    const today = getTodayDateKey();
    if (today.startsWith(selectedMonth)) return today;
    return `${selectedMonth}-01`;
  };

  const [amount, setAmount] = useState("");
  const [merchant, setMerchant] = useState("");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [date, setDate] = useState(defaultDateForMonth);
  const [justLogged, setJustLogged] = useState(false);

  useEffect(() => {
    setDate(defaultDateForMonth());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMonth]);

  useEffect(() => {
    if (!categories.some((c) => c.id === categoryId) && categories[0]) {
      setCategoryId(categories[0].id);
    }
  }, [categories, categoryId]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = Number.parseFloat(amount);
    if (!Number.isFinite(parsed) || parsed <= 0) return;

    onAddExpense({
      amount: Math.round(parsed * 100) / 100,
      merchant: merchant.trim() || "Quick Expense",
      categoryId: categoryId || categories[0]?.id || "general",
      date,
    });

    setAmount("");
    setMerchant("");
    setJustLogged(true);
    window.setTimeout(() => setJustLogged(false), 1400);
  }

  return (
    <section
      className="rounded-2xl border border-white/[0.08] p-5"
      style={{ backgroundColor: "var(--bg-card)" }}
    >
      <div className="mb-3.5">
        <h2 className="text-[14px] font-semibold tracking-tight text-[#ececea]">
          Quick Expense Log
        </h2>
        <p className="text-[11px] text-ink-muted">
          Logs straight into Safe to Spend and today&apos;s streak.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-2.5">
        <div className="grid grid-cols-5 gap-2">
          <div className="relative col-span-2">
            <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 font-mono text-[13px] text-ink-muted">
              $
            </span>
            <input
              type="number"
              inputMode="decimal"
              required
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              aria-label="Expense amount"
              className="w-full rounded-lg border border-white/[0.09] bg-white/[0.03] py-2 pr-2.5 pl-6 font-mono text-[13px] text-[#ececea] placeholder:text-ink-muted focus:border-white/[0.22] focus:outline-none"
            />
          </div>
          <input
            type="text"
            value={merchant}
            onChange={(e) => setMerchant(e.target.value)}
            placeholder="Merchant or note"
            aria-label="Merchant or description"
            className="col-span-3 rounded-lg border border-white/[0.09] bg-white/[0.03] px-2.5 py-2 text-[13px] text-[#ececea] placeholder:text-ink-muted focus:border-white/[0.22] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            aria-label="Expense category"
            className="rounded-lg border border-white/[0.09] bg-card px-2.5 py-2 text-[12px] text-[#ececea] focus:border-white/[0.22] focus:outline-none"
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            aria-label="Expense date"
            required
            className="rounded-lg border border-white/[0.09] bg-white/[0.03] px-2.5 py-2 font-mono text-[12px] text-[#ececea] focus:border-white/[0.22] focus:outline-none"
          />
        </div>

        <Button
          type="submit"
          className="w-full gap-1.5 border-transparent text-[#141414] transition-all hover:opacity-90"
          style={{ backgroundColor: "var(--ws-accent)" }}
        >
          {justLogged ? (
            <>
              <Check className="h-4 w-4" />
              Logged
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              Log expense
            </>
          )}
        </Button>
      </form>
    </section>
  );
}
