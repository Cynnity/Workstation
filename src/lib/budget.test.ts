import { describe, expect, it } from "vitest";
import { createStarterBudgetState, getMonthMetrics, getMonthTotals, getPredictedIncome, shiftMonthKey, billsPaid, isLate, togglePaid } from "./budget";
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

describe("ticking bills as paid", () => {
  const bill = (id: string, amount: number, more = {}) => ({ id, name: id, amount, dueDay: 5, categoryId: "a", active: true, ...more });

  it("is kept per month, and a second tap takes it back", () => {
    const paid = togglePaid(bill("rent", 900), "2030-02");
    expect(paid.paid).toEqual({ "2030-02": true });
    expect(togglePaid(paid, "2030-03").paid).toEqual({ "2030-02": true, "2030-03": true });
    expect(togglePaid(paid, "2030-02").paid).toEqual({});
  });

  it("counts what's paid and what's still to come, without the ones that are off", () => {
    const bills = [bill("rent", 900, { paid: { "2030-02": true } }), bill("music", 11.5), bill("old", 50, { active: false })];
    expect(billsPaid(bills, "2030-02")).toEqual({ paid: 1, of: 2, left: 11.5 });
    expect(billsPaid(bills, "2030-03")).toEqual({ paid: 0, of: 2, left: 911.5 });
  });

  it("is late when its day has passed this month, until it's ticked", () => {
    const late = bill("rent", 900);
    expect(isLate(late, "2030-02", "2030-02-06")).toBe(true);
    expect(isLate(late, "2030-02", "2030-02-05")).toBe(false);
    expect(isLate(late, "2030-01", "2030-02-06")).toBe(false);
    expect(isLate(togglePaid(late, "2030-02"), "2030-02", "2030-02-06")).toBe(false);
    expect(isLate({ ...late, dueDay: 31 }, "2030-02", "2030-02-28")).toBe(false);
  });

  it("doesn't take a paid bill off twice", () => {
    const state = createStarterBudgetState();
    const all = { ...state, recurringBills: state.recurringBills.map((b) => togglePaid(b, "2030-02")) };
    expect(getMonthMetrics(all, "2030-02").safeToSpend).toBe(getMonthMetrics(state, "2030-02").safeToSpend);
  });
});
