import { useEffect, useState } from "react";
import { Check, Plus } from "lucide-react";
import { FIELD } from "@/components/formStyles";
import { Button } from "@/components/ui/button";
import type { BudgetCategory } from "@/types/budget";

export interface NewExpense {
  amount: number;
  merchant: string;
  categoryId: string;
  date: string;
}

/** Amount, place, category and day. Used on the Budget page and in the quick log pop-up. */
export function ExpenseForm({
  categories,
  defaultDate,
  autoFocus = false,
  onLog,
}: {
  categories: BudgetCategory[];
  defaultDate: string;
  autoFocus?: boolean;
  onLog: (expense: NewExpense) => void;
}) {
  const [amount, setAmount] = useState("");
  const [merchant, setMerchant] = useState("");
  const [picked, setPicked] = useState("");
  const [date, setDate] = useState(defaultDate);
  const [justLogged, setJustLogged] = useState(false);

  useEffect(() => setDate(defaultDate), [defaultDate]);

  useEffect(() => {
    if (!justLogged) return;
    const timer = window.setTimeout(() => setJustLogged(false), 1400);
    return () => window.clearTimeout(timer);
  }, [justLogged]);

  // The picked category can be deleted while the form is open
  const categoryId = categories.some((c) => c.id === picked) ? picked : (categories[0]?.id ?? "general");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = Number.parseFloat(amount);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    onLog({
      amount: Math.round(parsed * 100) / 100,
      merchant: merchant.trim() || "Quick Expense",
      categoryId,
      date,
    });
    setAmount("");
    setMerchant("");
    setJustLogged(true);
  }

  return (
    <form onSubmit={submit} className="space-y-2.5">
      <div className="grid grid-cols-5 gap-2">
        <div className="relative col-span-2">
          <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 font-mono text-[13px] text-ink-muted">
            $
          </span>
          <input
            type="number"
            inputMode="decimal"
            required
            autoFocus={autoFocus}
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            aria-label="Amount in dollars"
            className={`${FIELD} pl-6 font-mono`}
          />
        </div>
        <input
          type="text"
          value={merchant}
          onChange={(e) => setMerchant(e.target.value)}
          placeholder="Merchant or note"
          aria-label="Merchant or note"
          className={`${FIELD} col-span-3`}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <select
          value={categoryId}
          onChange={(e) => setPicked(e.target.value)}
          aria-label="Category"
          className={FIELD}
        >
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          type="date"
          required
          value={date}
          onChange={(e) => setDate(e.target.value)}
          aria-label="Date"
          className={FIELD}
        />
      </div>
      <Button variant="accent" type="submit" className="w-full">
        {justLogged ? <Check /> : <Plus />}
        {justLogged ? "Logged" : "Log expense"}
      </Button>
    </form>
  );
}
