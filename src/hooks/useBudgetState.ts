import { useCallback, useMemo, useState } from "react";
import { useTodayKey } from "@/hooks/useNow";
import { usePersistedState } from "@/hooks/usePersistedState";
import {
  createStarterBudgetState,
  getMonthMetrics,
  shiftMonthKey,
  toMonthKey,
  togglePaid,
  withShiftIncome,
} from "@/lib/budget";
import { getTodayDateKey } from "@/config/widgets";
import { useToast } from "@/components/ToastProvider";
import { makeId } from "@/lib/id";
import { removeById } from "@/lib/removeById";
import type {
  BudgetCategory,
  BudgetState,
  ExpenseEntry,
  MonthKey,
  RecurringBill,
  SavingsGoal,
} from "@/types/budget";

export function useBudgetState(onLogActivity?: () => void) {
  const { state, settled, update: persist } = usePersistedState<BudgetState>({
    fileName: "budget.json",
    createInitial: createStarterBudgetState,
    isValid: (stored) =>
      stored.version === 1 && Array.isArray(stored.categories),
  });
  const { undo, show } = useToast();
  const [selectedMonth, setSelectedMonth] = useState<MonthKey>(() =>
    toMonthKey(),
  );
  const todayKey = useTodayKey();

  const currentMonthKey = todayKey.slice(0, 7) as MonthKey;
  const metrics = useMemo(
    () => getMonthMetrics(state, selectedMonth),
    // todayKey: days remaining and daily pace change at midnight
    [state, selectedMonth, todayKey],
  );
  const currentMonthMetrics = useMemo(
    () => getMonthMetrics(state, currentMonthKey),
    [state, currentMonthKey, todayKey],
  );

  const prevMonth = useCallback(
    () => setSelectedMonth((m) => shiftMonthKey(m, -1)),
    [],
  );
  const nextMonth = useCallback(
    () => setSelectedMonth((m) => shiftMonthKey(m, 1)),
    [],
  );
  const goToCurrentMonth = useCallback(
    () => setSelectedMonth(toMonthKey()),
    [],
  );

  const setMonthIncome = useCallback(
    (amount: number, monthKey = selectedMonth) => {
      const safe = Math.max(0, Number.isFinite(amount) ? amount : 0);
      persist((prev) => ({
        ...prev,
        monthlyIncomeByMonth: {
          ...prev.monthlyIncomeByMonth,
          [monthKey]: safe,
        },
      }));
    },
    [persist, selectedMonth],
  );

  const takeShiftIncome = useCallback(
    (monthKey: MonthKey, amount: number) => persist((prev) => withShiftIncome(prev, monthKey, amount)),
    [persist],
  );

  const addExpense = useCallback(
    (input: Omit<ExpenseEntry, "id" | "createdAt" | "monthKey">) => {
      if (!Number.isFinite(input.amount) || input.amount <= 0) return null;
      const date = input.date || getTodayDateKey();
      const entry: ExpenseEntry = {
        id: makeId("exp"),
        monthKey: date.slice(0, 7) as MonthKey,
        amount: input.amount,
        merchant: input.merchant.trim() || "Expense",
        categoryId: input.categoryId,
        date,
        note: input.note?.trim() || undefined,
        createdAt: Date.now(),
      };
      persist((prev) => ({
        ...prev,
        expenses: [entry, ...prev.expenses],
      }));
      onLogActivity?.();
      return entry.id;
    },
    [persist, onLogActivity],
  );

  /** Adds many at once; a single Undo takes them all out again. */
  const importExpenses = useCallback(
    (
      list: Pick<ExpenseEntry, "amount" | "merchant" | "categoryId" | "date">[],
    ) => {
      const now = Date.now();
      const entries = list.map((input, i): ExpenseEntry => ({
        ...input,
        id: `${makeId("exp")}${i}`,
        monthKey: input.date.slice(0, 7) as MonthKey,
        createdAt: now,
      }));
      const ids = new Set(entries.map((e) => e.id));
      persist((prev) => ({
        ...prev,
        expenses: [...entries, ...prev.expenses],
      }));
      show({
        key: "undo",
        message: `Imported ${entries.length} ${
          entries.length === 1 ? "expense" : "expenses"
        }`,
        action: {
          label: "Undo",
          run: () =>
            persist((prev) => ({
              ...prev,
              expenses: prev.expenses.filter((e) => !ids.has(e.id)),
            })),
        },
        durationMs: 12_000,
      });
      onLogActivity?.();
    },
    [persist, show, onLogActivity],
  );

  const deleteExpense = useCallback(
    (id: string) => {
      persist((prev) => {
        const { rest, removed, restore } = removeById(prev.expenses, id);
        if (removed) {
          undo(removed.merchant, () =>
            persist((now) => ({ ...now, expenses: restore(now.expenses) })),
          );
        }
        return { ...prev, expenses: rest };
      });
    },
    [persist, undo],
  );

  const updateCategoryLimit = useCallback(
    (categoryId: string, limit: number) => {
      const safe = Math.max(0, Number.isFinite(limit) ? limit : 0);
      persist((prev) => ({
        ...prev,
        categories: prev.categories.map((c) =>
          c.id === categoryId ? { ...c, limit: safe } : c,
        ),
      }));
    },
    [persist],
  );

  const addCategory = useCallback(
    (name: string, limit: number, color: string) => {
      const clean = name.trim();
      if (!clean) return;
      const cat: BudgetCategory = {
        id: makeId("cat"),
        name: clean,
        limit: Math.max(0, Number.isFinite(limit) ? limit : 0),
        color,
      };
      persist((prev) => ({
        ...prev,
        categories: [...prev.categories, cat],
      }));
    },
    [persist],
  );

  const deleteCategory = useCallback(
    (categoryId: string) => {
      persist((prev) => {
        if (prev.categories.length <= 1) return prev;
        return {
          ...prev,
          categories: prev.categories.filter((c) => c.id !== categoryId),
        };
      });
    },
    [persist],
  );

  const addBill = useCallback(
    (input: Omit<RecurringBill, "id" | "active">) => {
      const clean = input.name.trim();
      if (!clean) return;
      const bill: RecurringBill = {
        id: makeId("bill"),
        name: clean,
        amount: Math.max(0, Number.isFinite(input.amount) ? input.amount : 0),
        dueDay: Math.min(31, Math.max(1, Math.round(input.dueDay || 1))),
        categoryId: input.categoryId,
        active: true,
      };
      persist((prev) => ({
        ...prev,
        recurringBills: [...prev.recurringBills, bill].sort(
          (a, b) => a.dueDay - b.dueDay,
        ),
      }));
    },
    [persist],
  );

  const updateBill = useCallback(
    (billId: string, input: Omit<RecurringBill, "id" | "active">) => {
      persist((prev) => ({
        ...prev,
        recurringBills: prev.recurringBills
          .map((b) => (b.id === billId ? { ...b, ...input } : b))
          .sort((a, b) => a.dueDay - b.dueDay),
      }));
    },
    [persist],
  );

  const toggleBillActive = useCallback(
    (billId: string) => {
      persist((prev) => ({
        ...prev,
        recurringBills: prev.recurringBills.map((b) =>
          b.id === billId ? { ...b, active: !b.active } : b,
        ),
      }));
    },
    [persist],
  );

  const toggleBillPaid = useCallback(
    (billId: string, monthKey: MonthKey) =>
      persist((prev) => ({
        ...prev,
        recurringBills: prev.recurringBills.map((b) => (b.id === billId ? togglePaid(b, monthKey) : b)),
      })),
    [persist],
  );

  const deleteBill = useCallback(
    (billId: string) => {
      persist((prev) => {
        const bills = removeById(prev.recurringBills, billId);
        if (bills.removed) {
          undo(bills.removed.name, () =>
            persist((now) => ({
              ...now,
              recurringBills: bills.restore(now.recurringBills),
            })),
          );
        }
        return { ...prev, recurringBills: bills.rest };
      });
    },
    [persist, undo],
  );

  const addGoal = useCallback(
    (goal: Omit<SavingsGoal, "id" | "saved">) =>
      persist((prev) => ({
        ...prev,
        goals: [...(prev.goals ?? []), { ...goal, id: makeId("goal"), saved: 0 }],
      })),
    [persist],
  );

  const saveToGoal = useCallback(
    (id: string, amount: number) =>
      persist((prev) => ({
        ...prev,
        goals: prev.goals?.map((g) =>
          g.id === id
            ? { ...g, saved: Math.max(0, Math.round((g.saved + amount) * 100) / 100) }
            : g,
        ),
      })),
    [persist],
  );

  const deleteGoal = useCallback(
    (id: string) =>
      persist((prev) => {
        const goals = removeById(prev.goals ?? [], id);
        if (goals.removed) {
          undo(goals.removed.name, () =>
            persist((now) => ({ ...now, goals: goals.restore(now.goals ?? []) })),
          );
        }
        return { ...prev, goals: goals.rest };
      }),
    [persist, undo],
  );

  const clearMonthExpenses = useCallback(() => {
    persist((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((e) => e.monthKey !== selectedMonth),
    }));
  }, [persist, selectedMonth]);

  return {
    settled,
    state,
    selectedMonth,
    currentMonthKey,
    metrics,
    currentMonthMetrics,
    prevMonth,
    nextMonth,
    goToCurrentMonth,
    setMonthIncome,
    takeShiftIncome,
    addExpense,
    importExpenses,
    selectMonth: setSelectedMonth,
    deleteExpense,
    updateCategoryLimit,
    addCategory,
    deleteCategory,
    addBill,
    updateBill,
    toggleBillActive,
    toggleBillPaid,
    deleteBill,
    clearMonthExpenses,
    addGoal,
    saveToGoal,
    deleteGoal,
  };
}
