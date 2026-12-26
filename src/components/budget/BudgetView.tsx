import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeftRight,
  Braces,
  ChevronLeft,
  ChevronRight,
  ReceiptText,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatMonthLabel } from "@/lib/budget";
import type {
  BudgetCategory,
  BudgetMonthMetrics,
  MonthKey,
  RecurringBill,
} from "@/types/budget";
import { BudgetHero } from "./BudgetHero";
import { CategoryBudgetsCard } from "./CategoryBudgetsCard";
import { QuickExpenseCard } from "./QuickExpenseCard";
import { RecurringBillsCard } from "./RecurringBillsCard";

interface BudgetViewProps {
  metrics: BudgetMonthMetrics;
  categories: BudgetCategory[];
  recurringBills: RecurringBill[];
  selectedMonth: MonthKey;
  currentMonthKey: MonthKey;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onGoToCurrentMonth: () => void;
  onUpdateIncome: (amount: number) => void;
  onAddExpense: (input: {
    amount: number;
    merchant: string;
    categoryId: string;
    date: string;
    note?: string;
  }) => void;
  onDeleteExpense: (id: string) => void;
  onUpdateCategoryLimit: (categoryId: string, limit: number) => void;
  onAddCategory: (name: string, limit: number, color: string) => void;
  onDeleteCategory: (categoryId: string) => void;
  onToggleBill: (id: string) => void;
  onAddBill: (bill: Omit<RecurringBill, "id" | "active">) => void;
  onDeleteBill: (id: string) => void;
  onClearMonthExpenses: () => void;
  onOpenCurrency: () => void;
}

export function BudgetView({
  metrics,
  categories,
  recurringBills,
  selectedMonth,
  currentMonthKey,
  onPrevMonth,
  onNextMonth,
  onGoToCurrentMonth,
  onUpdateIncome,
  onAddExpense,
  onDeleteExpense,
  onUpdateCategoryLimit,
  onAddCategory,
  onDeleteCategory,
  onToggleBill,
  onAddBill,
  onDeleteBill,
  onClearMonthExpenses,
  onOpenCurrency,
}: BudgetViewProps) {
  const [filterCategoryId, setFilterCategoryId] = useState<string | null>(null);

  const visibleExpenses = useMemo(() => {
    if (!filterCategoryId) return metrics.monthExpenses;
    return metrics.monthExpenses.filter(
      (e) => e.categoryId === filterCategoryId,
    );
  }, [metrics.monthExpenses, filterCategoryId]);

  const filterCat = categories.find((c) => c.id === filterCategoryId);
  const isCurrentMonth = selectedMonth === currentMonthKey;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-4"
    >
      {/* Month Switcher + FX Converter + Storage Pill */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 rounded-full border border-white/[0.08] p-1"
          style={{ backgroundColor: "var(--bg-sidebar)" }}
        >
          <button
            type="button"
            onClick={onPrevMonth}
            aria-label="Previous month"
            className="flex h-7 w-7 items-center justify-center rounded-full text-[#a1a19e] transition-colors hover:bg-white/[0.07] hover:text-[#ececea]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[136px] px-2 text-center text-[13px] font-medium text-[#ececea]">
            {formatMonthLabel(selectedMonth)}
          </span>
          <button
            type="button"
            onClick={onNextMonth}
            aria-label="Next month"
            className="flex h-7 w-7 items-center justify-center rounded-full text-[#a1a19e] transition-colors hover:bg-white/[0.07] hover:text-[#ececea]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isCurrentMonth && (
            <Button
              variant="outline"
              size="sm"
              onClick={onGoToCurrentMonth}
              className="border-white/[0.1] bg-white/[0.04] text-[12px] text-[#ececea]"
            >
              Jump to current month
            </Button>
          )}
          <button
            type="button"
            onClick={onOpenCurrency}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] px-2.5 py-1 text-[11px] font-medium text-[#ececea] transition-colors hover:border-white/[0.18] hover:bg-white/[0.06]"
            style={{ backgroundColor: "var(--bg-sidebar)" }}
            title="Convert travel currency & log to Budget"
          >
            <ArrowLeftRight
              className="h-3 w-3"
              style={{ color: "var(--ws-accent)" }}
            />
            FX Converter
          </button>
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] px-2.5 py-1 font-mono text-[10px] text-[#a1a19e]"
            style={{ backgroundColor: "var(--bg-sidebar)" }}
            title="Persisted to Dexie IndexedDB and queued for data/budget.json"
          >
            <Braces
              className="h-3 w-3"
              style={{ color: "var(--ws-accent)" }}
            />
            data/budget.json
          </span>
        </div>
      </div>

      {/* Hero: Safe to Spend & Daily Pace */}
      <BudgetHero metrics={metrics} onUpdateIncome={onUpdateIncome} />

      {/* Main 2-column Rocket Money–style grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Category Budgets + Expense Log */}
        <div className="space-y-4 lg:col-span-7">
          <CategoryBudgetsCard
            breakdowns={metrics.categoryBreakdowns}
            selectedCategoryId={filterCategoryId}
            onSelectCategory={setFilterCategoryId}
            onUpdateLimit={onUpdateCategoryLimit}
            onAddCategory={onAddCategory}
            onDeleteCategory={onDeleteCategory}
          />

          {/* Recent Expenses Log */}
          <section
            className="rounded-2xl border border-white/[0.08] p-5"
            style={{ backgroundColor: "var(--bg-card)" }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-[14px] font-semibold tracking-tight text-[#ececea]">
                  Expenses
                </h2>
                <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-[#a1a19e]">
                  {visibleExpenses.length}
                </span>
                {filterCat && (
                  <button
                    type="button"
                    onClick={() => setFilterCategoryId(null)}
                    className="inline-flex items-center gap-1 rounded-full bg-white/[0.07] px-2 py-0.5 text-[10px] text-[#ececea] hover:bg-white/[0.12]"
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: filterCat.color }}
                    />
                    {filterCat.name}
                    <X className="h-2.5 w-2.5" />
                  </button>
                )}
              </div>

              {metrics.monthExpenses.length > 0 && (
                <button
                  type="button"
                  onClick={onClearMonthExpenses}
                  className="text-[11px] text-[#6e6e6b] transition-colors hover:text-red-300"
                >
                  Clear month
                </button>
              )}
            </div>

            <div className="mt-3.5 space-y-1.5">
              {visibleExpenses.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.1] px-4 py-8 text-center">
                  <ReceiptText className="mb-2 h-5 w-5 text-[#6e6e6b]" />
                  <p className="text-[12px] text-[#a1a19e]">
                    {filterCat
                      ? `No expenses in ${filterCat.name} for ${formatMonthLabel(selectedMonth)}.`
                      : `No expenses logged for ${formatMonthLabel(selectedMonth)} yet.`}
                  </p>
                </div>
              ) : (
                <AnimatePresence initial={false}>
                  {visibleExpenses.map((exp) => {
                    const cat = categories.find((c) => c.id === exp.categoryId);
                    return (
                      <motion.div
                        key={exp.id}
                        layout
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -12 }}
                        transition={{ duration: 0.16 }}
                        className="group flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5 transition-colors hover:border-white/[0.11]"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{
                              backgroundColor: cat?.color ?? "#a1a19e",
                            }}
                          />
                          <div className="min-w-0">
                            <div className="truncate text-[13px] font-medium text-[#ececea]">
                              {exp.merchant}
                            </div>
                            <div className="truncate text-[10px] text-[#6e6e6b]">
                              {cat?.name ?? "Other"} · {exp.date}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <span className="font-mono text-[13px] font-medium text-[#ececea]">
                            -{formatCurrency(exp.amount, true)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onDeleteExpense(exp.id)}
                            aria-label={`Delete ${exp.merchant}`}
                            className="rounded p-1 text-[#6e6e6b] opacity-0 transition-all group-hover:opacity-100 hover:bg-red-500/15 hover:text-red-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              )}
            </div>
          </section>
        </div>

        {/* Right: Quick Expense Log + Recurring Bills */}
        <div className="space-y-4 lg:col-span-5">
          <QuickExpenseCard
            categories={categories}
            selectedMonth={selectedMonth}
            onAddExpense={onAddExpense}
          />

          <RecurringBillsCard
            bills={recurringBills}
            categories={categories}
            onToggleBill={onToggleBill}
            onAddBill={onAddBill}
            onDeleteBill={onDeleteBill}
          />
        </div>
      </div>
    </motion.div>
  );
}
