import { describe, expect, it } from "vitest";
import {
  createStarterBudgetState,
  getMonthMetrics,
  getMonthTotals,
  getPredictedIncome,
  shiftMonthKey,
} from "./budget";
import type { BudgetState, ExpenseEntry, MonthKey } from "@/types/budget";

const expense = (date: string, amount: number, categoryId = "groceries") =>
  ({
    id: `${date}-${amount}`,
    monthKey: date.slice(0, 7) as MonthKey,
    date,
    amount,
    categoryId,
    merchant: "Shop",
    createdAt: 0,
  }) satisfies ExpenseEntry;

const state = (patch: Partial<BudgetState>): BudgetState => ({
  ...createStarterBudgetState(new Date(2026, 5, 10)),
  monthlyIncomeByMonth: { "2026-06": 1000 },
  recurringBills: [
    { id: "a", name: "Rent", amount: 400, dueDay: 1, categoryId: "x", active: true },
    { id: "b", name: "Old", amount: 99, dueDay: 1, categoryId: "x", active: false },
  ],
  expenses: [],
  ...patch,
});

describe("budget totals", () => {
  it("subtracts active bills and this month's expenses from income", () => {
    const m = getMonthMetrics(
      state({ expenses: [expense("2026-06-02", 50), expense("2026-05-30", 700)] }),
      "2026-06",
      new Date(2026, 5, 21),
    );
    expect(m.safeToSpend).toBe(550);
    expect(m.daysRemaining).toBe(10);
    expect(m.dailyPace).toBe(55);
    expect(m.categoryBreakdowns.find((c) => c.category.id === "groceries")?.spent).toBe(50);
  });

  it("carries income forward from the latest earlier month", () => {
    const s = state({ monthlyIncomeByMonth: { "2026-03": 10, "2026-05": 20 } });
    expect(getPredictedIncome(s, "2026-06")).toBe(20);
    expect(getPredictedIncome(s, "2026-04")).toBe(10);
    expect(getPredictedIncome(s, "2026-01")).toBe(s.defaultIncome);
  });

  it("totals each month, including empty ones and across a new year", () => {
    const totals = getMonthTotals(
      state({
        expenses: [
          expense("2025-12-31", 10),
          expense("2026-02-01", 5),
          expense("2026-02-02", 8, "gone"),
        ],
      }),
      "2026-02",
      3,
    );
    expect(totals).toEqual([
      { monthKey: "2025-12", total: 10, topCategory: "Groceries" },
      { monthKey: "2026-01", total: 0, topCategory: null },
      { monthKey: "2026-02", total: 13, topCategory: "Other" },
    ]);
    expect(shiftMonthKey("2026-01", -1)).toBe("2025-12");
  });
});
