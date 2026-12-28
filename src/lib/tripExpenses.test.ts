import { describe, expect, it } from "vitest";
import { expenseYen, mergeExpenses, type ImportedExpense } from "./tripExpenses";
import type { TripExpense } from "@/types/trip";

const ticket: ImportedExpense = {
  date: "2026-11-09",
  title: "Museum ticket",
  category: "Activity",
  amountUsd: 33.04,
};
const byHand: TripExpense = {
  id: "jpx-by-hand",
  date: "2026-12-01",
  title: "museum ticket ",
  category: "Activity",
  amountJpy: 5000,
  createdAt: 1,
};

describe("imported trip expenses", () => {
  it("keeps a dollar amount the same when the rate moves", () => {
    const [saved] = mergeExpenses([], [ticket], 150);
    expect(saved.amountJpy).toBe(4956);
    expect(expenseYen(saved, 160) / 160).toBeCloseTo(33.04);
    expect(expenseYen(byHand, 160)).toBe(5000);
  });

  it("updates instead of duplicating when imported again", () => {
    const once = mergeExpenses([], [ticket], 150);
    const again = mergeExpenses(once, [{ ...ticket, date: "2026-11-05", amountUsd: 40 }], 150);
    expect(again).toHaveLength(1);
    expect(again[0]).toMatchObject({ id: once[0].id, date: "2026-11-05", amountUsd: 40, amountJpy: 6000 });
  });

  it("switches an entry from dollars to yen", () => {
    const once = mergeExpenses([], [ticket], 150);
    const { amountUsd: _, ...rest } = ticket;
    const [saved] = mergeExpenses(once, [{ ...rest, amountJpy: 5200 }], 150);
    expect(expenseYen(saved, 160)).toBe(5200);
  });

  it("leaves an entry added by hand alone and doesn't count it twice", () => {
    expect(mergeExpenses([byHand], [ticket], 150)).toEqual([byHand]);
  });

  it("keeps two lines with the same title, and titles without Latin letters, apart", () => {
    const lines = [ticket, ticket, { ...ticket, title: "お土産" }, { ...ticket, title: "切符" }];
    const once = mergeExpenses([], lines, 150);
    expect(new Set(once.map((e) => e.id)).size).toBe(4);
    expect(mergeExpenses(once, lines, 150)).toHaveLength(4);
  });
});
