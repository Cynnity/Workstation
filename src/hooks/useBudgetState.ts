import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createStarterBudgetState,
  getMonthMetrics,
  shiftMonthKey,
  toMonthKey,
} from "@/lib/budget";
import { storage } from "@/lib/storage";
import type {
  BudgetCategory,
  BudgetState,
  ExpenseEntry,
  MonthKey,
  RecurringBill,
} from "@/types/budget";

const BUDGET_FILE = "budget.json";

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function useBudgetState(onLogActivity?: () => void) {
  const [state, setState] = useState<BudgetState>(() =>
    createStarterBudgetState(),
  );
  const [selectedMonth, setSelectedMonth] = useState<MonthKey>(() =>
    toMonthKey(),
  );
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      try {
        const stored = await storage.readJson<BudgetState>(BUDGET_FILE);
        if (cancelled) return;
        if (stored && stored.version === 1 && Array.isArray(stored.categories)) {
          setState(stored);
        } else {
          const starter = createStarterBudgetState();
          setState(starter);
          await storage.writeJson(BUDGET_FILE, starter);
        }
      } catch (err) {
        console.warn("[budget] Failed to hydrate budget.json:", err);
      } finally {
        if (!cancelled) setHydrated(true);
      }
    }

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  const persist = useCallback((updater: (prev: BudgetState) => BudgetState) => {
    setState((prev) => {
      const next = { ...updater(prev), updatedAt: Date.now() };
      void storage.writeJson(BUDGET_FILE, next);
      return next;
    });
  }, []);

  const currentMonthKey = useMemo(() => toMonthKey(), []);
  const metrics = useMemo(
    () => getMonthMetrics(state, selectedMonth),
    [state, selectedMonth],
  );
  const currentMonthMetrics = useMemo(
    () => getMonthMetrics(state, currentMonthKey),
    [state, currentMonthKey],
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

  const addExpense = useCallback(
    (input: Omit<ExpenseEntry, "id" | "createdAt" | "monthKey"> & { monthKey?: MonthKey }) => {
      const monthKey = (input.date?.slice(0, 7) as MonthKey) || input.monthKey || selectedMonth;
      const entry: ExpenseEntry = {
        id: makeId("exp"),
        monthKey,
        amount: Math.max(0, input.amount),
        merchant: input.merchant.trim() || "Expense",
        categoryId: input.categoryId,
        date: input.date,
        note: input.note?.trim() || undefined,
        createdAt: Date.now(),
      };
      persist((prev) => ({
        ...prev,
        expenses: [entry, ...prev.expenses],
      }));
      onLogActivity?.();
    },
    [persist, selectedMonth, onLogActivity],
  );

  const deleteExpense = useCallback(
    (id: string) => {
      persist((prev) => ({
        ...prev,
        expenses: prev.expenses.filter((e) => e.id !== id),
      }));
    },
    [persist],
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

  const deleteBill = useCallback(
    (billId: string) => {
      persist((prev) => ({
        ...prev,
        recurringBills: prev.recurringBills.filter((b) => b.id !== billId),
      }));
    },
    [persist],
  );

  const clearMonthExpenses = useCallback(() => {
    persist((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((e) => e.monthKey !== selectedMonth),
    }));
  }, [persist, selectedMonth]);

  return {
    hydrated,
    state,
    selectedMonth,
    currentMonthKey,
    metrics,
    currentMonthMetrics,
    prevMonth,
    nextMonth,
    goToCurrentMonth,
    setMonthIncome,
    addExpense,
    deleteExpense,
    updateCategoryLimit,
    addCategory,
    deleteCategory,
    addBill,
    toggleBillActive,
    deleteBill,
    clearMonthExpenses,
  };
}
