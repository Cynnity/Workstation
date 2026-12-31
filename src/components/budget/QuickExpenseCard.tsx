import { getTodayDateKey } from "@/config/widgets";
import type { BudgetCategory, MonthKey } from "@/types/budget";
import { ExpenseForm, type NewExpense } from "./ExpenseForm";

export function QuickExpenseCard({
  categories,
  selectedMonth,
  onAddExpense,
}: {
  categories: BudgetCategory[];
  selectedMonth: MonthKey;
  onAddExpense: (expense: NewExpense) => void;
}) {
  const today = getTodayDateKey();
  return (
    <section className="rounded-2xl border border-line/[0.08] bg-card p-5">
      <div className="mb-3.5">
        <h2 className="text-[14px] font-semibold tracking-tight text-ink">Quick Expense Log</h2>
        <p className="text-[11px] text-ink-muted">
          Logs straight into Safe to Spend and today&apos;s streak.
        </p>
      </div>
      <ExpenseForm
        categories={categories}
        defaultDate={today.startsWith(selectedMonth) ? today : `${selectedMonth}-01`}
        onLog={onAddExpense}
      />
    </section>
  );
}
