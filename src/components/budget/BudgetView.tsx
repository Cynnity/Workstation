import { SavingsGoalsCard } from "@/components/budget/SavingsGoalsCard";
import type { SavingsGoal } from "@/types/budget";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileUp,
  ReceiptText,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { useConfirm } from "@/components/ConfirmDialog";
import { SectionPage } from "@/components/SectionPage";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatMonthLabel } from "@/lib/budget";
import type {
  BudgetCategory,
  BudgetMonthMetrics,
  BudgetState,
  ExpenseEntry,
  MonthKey,
  RecurringBill,
} from "@/types/budget";
import { SectionTabs } from "@/components/SectionTabs";
import type { Shifts } from "@/hooks/useShifts";
import { BudgetHero } from "./BudgetHero";
import { CategoryBudgetsCard } from "./CategoryBudgetsCard";
import { CsvImportDialog } from "./CsvImportDialog";
import { IncomeOffer } from "./IncomeOffer";
import { QuickExpenseCard } from "./QuickExpenseCard";
import { RecurringBillsCard } from "./RecurringBillsCard";
import { ShiftsView } from "./ShiftsView";
import { SpendingTrendCard } from "./SpendingTrendCard";
import { formatDay } from "@/lib/when";

const TABS = [
  { id: "budget", label: "Budget", icon: Wallet },
  { id: "shifts", label: "Shifts and pay", icon: Clock },
] as const;

interface BudgetViewProps {
  /** Opened from somewhere else, straight on the shifts */
  openShifts: boolean;
  onOpened: () => void;
  budget: BudgetState;
  shifts: Shifts;
  onTakeShiftIncome: (month: MonthKey, amount: number) => void;
  metrics: BudgetMonthMetrics;
  categories: BudgetCategory[];
  expenses: ExpenseEntry[];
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
  onImportExpenses: (
    list: Pick<ExpenseEntry, "amount" | "merchant" | "categoryId" | "date">[],
  ) => void;
  onSelectMonth: (month: MonthKey) => void;
  onDeleteExpense: (id: string) => void;
  onUpdateCategoryLimit: (categoryId: string, limit: number) => void;
  onAddCategory: (name: string, limit: number, color: string) => void;
  onDeleteCategory: (categoryId: string) => void;
  onToggleBill: (id: string) => void;
  onPayBill: (id: string, month: MonthKey) => void;
  onAddBill: (bill: Omit<RecurringBill, "id" | "active">) => void;
  onUpdateBill: (id: string, bill: Omit<RecurringBill, "id" | "active">) => void;
  onDeleteBill: (id: string) => void;
  onClearMonthExpenses: () => void;
  onOpenCurrency: () => void;
  goals: SavingsGoal[];
  onAddGoal: (goal: Omit<SavingsGoal, "id" | "saved">) => void;
  onSaveToGoal: (id: string, amount: number) => void;
  onDeleteGoal: (id: string) => void;
}

export function BudgetView({
  budget,
  shifts,
  onTakeShiftIncome,
  metrics,
  categories,
  expenses,
  recurringBills,
  selectedMonth,
  currentMonthKey,
  onPrevMonth,
  onNextMonth,
  onGoToCurrentMonth,
  onUpdateIncome,
  onAddExpense,
  onImportExpenses,
  onSelectMonth,
  onDeleteExpense,
  onUpdateCategoryLimit,
  onAddCategory,
  onDeleteCategory,
  onToggleBill,
  onPayBill,
  onAddBill,
  onUpdateBill,
  onDeleteBill,
  onClearMonthExpenses,
  onOpenCurrency,
  goals,
  onAddGoal,
  onSaveToGoal,
  onDeleteGoal,
  openShifts,
  onOpened,
}: BudgetViewProps) {
  const [pickedCategoryId, setFilterCategoryId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("budget");
  useEffect(() => {
    if (!openShifts) return;
    setTab("shifts");
    onOpened();
  }, [openShifts, onOpened]);
  const confirm = useConfirm();
  // Drops the filter if its category has been deleted
  const filterCat = categories.find((c) => c.id === pickedCategoryId);
  const filterCategoryId = filterCat?.id ?? null;

  const visibleExpenses = useMemo(() => {
    if (!filterCategoryId) return metrics.monthExpenses;
    return metrics.monthExpenses.filter(
      (e) => e.categoryId === filterCategoryId,
    );
  }, [metrics.monthExpenses, filterCategoryId]);

  const isCurrentMonth = selectedMonth === currentMonthKey;

  async function handleClearMonth() {
    const count = metrics.monthExpenses.length;
    const ok = await confirm({
      title: `Clear ${formatMonthLabel(selectedMonth)}?`,
      description: `${count} logged ${
        count === 1 ? "expense" : "expenses"
      } will be deleted. This can't be undone.`,
      confirmLabel: "Clear month",
    });
    if (ok) onClearMonthExpenses();
  }

  async function handleDeleteCategory(categoryId: string) {
    const category = categories.find((c) => c.id === categoryId);
    const ok = await confirm({
      title: `Delete ${category?.name ?? "category"}?`,
      description:
        "Its limit is removed. Expenses already logged are kept and shown as Other.",
      confirmLabel: "Delete category",
    });
    if (ok) onDeleteCategory(categoryId);
  }

  return (
    <SectionPage>
      <SectionTabs label="Budget or shifts" tabs={TABS} value={tab} onChange={setTab} />
      {/* Month Switcher + FX Converter + Storage Pill */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 rounded-full border border-line/[0.08] p-1"
          style={{ backgroundColor: "var(--bg-sidebar)" }}
        >
          <button
            type="button"
            onClick={onPrevMonth}
            aria-label="Previous month"
            className="flex h-7 w-7 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-line/[0.07] hover:text-ink"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[136px] px-2 text-center text-[13px] font-medium text-ink">
            {formatMonthLabel(selectedMonth)}
          </span>
          <button
            type="button"
            onClick={onNextMonth}
            aria-label="Next month"
            className="flex h-7 w-7 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-line/[0.07] hover:text-ink"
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
              className="border-line/[0.1] bg-line/[0.04] text-[12px] text-ink"
            >
              Jump to current month
            </Button>
          )}
          <button
            type="button"
            onClick={onOpenCurrency}
            className="inline-flex items-center gap-1.5 rounded-full border border-line/[0.08] px-2.5 py-1 pointer-coarse:py-2 text-[11px] font-medium text-ink transition-colors hover:border-line/[0.18] hover:bg-line/[0.06]"
            style={{ backgroundColor: "var(--bg-sidebar)" }}
            title="Convert yen and dollars"
          >
            <ArrowLeftRight
              className="h-3 w-3"
              style={{ color: "var(--ws-accent)" }}
            />
            Currency
          </button>
        </div>
      </div>

      {tab === "shifts" && (
        <ShiftsView shifts={shifts} month={selectedMonth} budget={budget} onTakeIncome={onTakeShiftIncome} />
      )}

      {tab === "budget" && (
        <>
          {/* Hero: Safe to Spend & Daily Pace */}
          <BudgetHero metrics={metrics} onUpdateIncome={onUpdateIncome} />
          <IncomeOffer shifts={shifts.state} month={selectedMonth} budget={budget} onTake={onTakeShiftIncome} quiet />
          {shifts.state.rules.length === 0 && shifts.state.added.length === 0 && shifts.state.rates.length === 0 && (
            <button
              type="button"
              onClick={() => setTab("shifts")}
              className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-line/[0.14] px-4 py-3 text-left text-[12.5px] text-ink-soft hover:text-ink"
            >
              <Clock className="h-4 w-4 shrink-0 text-[var(--ws-accent)]" />
              Add your shifts and hourly rate to see what you’ve earned and what each payday should bring in.
              <ChevronRight className="ml-auto h-4 w-4 shrink-0" />
            </button>
          )}

          {/* Main 2-column Rocket Money–style grid */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Left: Category Budgets + Expense Log */}
            <div className="max-lg:contents lg:col-span-7 lg:space-y-4">
              <CategoryBudgetsCard
                breakdowns={metrics.categoryBreakdowns}
                selectedCategoryId={filterCategoryId}
                onSelectCategory={setFilterCategoryId}
                onUpdateLimit={onUpdateCategoryLimit}
                onAddCategory={onAddCategory}
                onDeleteCategory={(id) => void handleDeleteCategory(id)}
              />

              {/* Recent Expenses Log */}
              <section
                className="rounded-2xl border border-line/[0.08] p-5"
                style={{ backgroundColor: "var(--bg-card)" }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h2 className="text-[14px] font-semibold tracking-tight text-ink">
                      Expenses
                    </h2>
                    <span className="rounded-full border border-line/[0.08] bg-line/[0.04] px-2 py-0.5 font-mono text-[11px] text-ink-soft">
                      {visibleExpenses.length}
                    </span>
                    {filterCat && (
                      <button
                        type="button"
                        onClick={() => setFilterCategoryId(null)}
                        aria-label={`Clear ${filterCat.name} filter`}
                        className="inline-flex items-center gap-1 rounded-full bg-line/[0.07] px-2 py-0.5 text-[11px] text-ink hover:bg-line/[0.12]"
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

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setImportOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line/[0.1] px-2.5 py-1 pointer-coarse:py-2 text-[11px] font-medium text-ink transition-colors hover:border-line/[0.2] hover:bg-line/[0.05]"
                    >
                      <FileUp className="h-3 w-3" />
                      Import CSV
                    </button>
                    {metrics.monthExpenses.length > 0 && (
                      <button
                        type="button"
                        onClick={() => void handleClearMonth()}
                        className="text-[11px] text-ink-muted transition-colors hover:text-danger"
                      >
                        Clear month
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-3.5 space-y-1.5">
                  {visibleExpenses.length === 0 ? (
                    <EmptyState
                      icon={ReceiptText}
                      title={
                        filterCat
                          ? `Nothing in ${filterCat.name} for ${formatMonthLabel(selectedMonth)}`
                          : `No expenses in ${formatMonthLabel(selectedMonth)} yet`
                      }
                      hint="Add one above, or import a CSV file from your bank."
                    />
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
                            className="group flex items-center justify-between gap-3 rounded-xl border border-line/[0.06] bg-line/[0.02] px-3 py-2.5 transition-colors hover:border-line/[0.11]"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{
                                  backgroundColor:
                                    cat?.color ?? "var(--text-secondary)",
                                }}
                              />
                              <div className="min-w-0">
                                <div className="truncate text-[13px] font-medium text-ink">
                                  {exp.merchant}
                                </div>
                                <div className="truncate text-[11px] text-ink-muted">
                                  {cat?.name ?? "Other"} · {formatDay(exp.date)}
                                </div>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              <span className="font-mono text-[13px] font-medium text-ink">
                                -{formatCurrency(exp.amount, true)}
                              </span>
                              <button
                                type="button"
                                onClick={() => onDeleteExpense(exp.id)}
                                aria-label={`Delete ${exp.merchant}`}
                                className="rounded p-1.5 text-ink-muted reveal-on-hover transition-all hover:bg-red-500/15 hover:text-danger"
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
            <div className="max-lg:contents lg:col-span-5 lg:space-y-4">
              {/* First on phones: it's what the section is opened for most */}
              <div className="max-lg:order-first">
                <QuickExpenseCard
                  categories={categories}
                  selectedMonth={selectedMonth}
                  onAddExpense={onAddExpense}
                />
              </div>

              <SpendingTrendCard
                expenses={expenses}
                categories={categories}
                selectedMonth={selectedMonth}
                currentMonthKey={currentMonthKey}
                onSelectMonth={onSelectMonth}
              />

              <SavingsGoalsCard
                goals={goals}
                onAdd={onAddGoal}
                onSave={onSaveToGoal}
                onDelete={onDeleteGoal}
              />

              <RecurringBillsCard
                bills={recurringBills}
                categories={categories}
                month={selectedMonth}
                onToggleBill={onToggleBill}
                onPayBill={onPayBill}
                onAddBill={onAddBill}
                onUpdateBill={onUpdateBill}
                onDeleteBill={onDeleteBill}
              />
            </div>
          </div>

        </>
      )}

      <CsvImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        categories={categories}
        expenses={expenses}
        onImport={onImportExpenses}
      />
    </SectionPage>
  );
}
