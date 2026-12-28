import { describe, expect, it } from "vitest";
import { budgetRows } from "./tripBudget";
import type { TripExpense } from "@/types/trip";

const spent = (category: TripExpense["category"], amountJpy: number): TripExpense => ({
  id: category + amountJpy,
  date: "",
  title: category,
  category,
  amountJpy,
  createdAt: 1,
});

describe("money set aside for each part of the trip", () => {
  it("counts sightseeing and activities as fun, and shows what is left", () => {
    const rows = budgetRows(
      { Fun: 100, Emergency: 50 },
      [spent("Sightseeing", 1500), spent("Activity", 3000), spent("Emergency", 9000), spent("Food", 150)],
      150,
    );
    expect(rows.map((r) => r.group)).toEqual(["Hotel", "Transit", "Food", "Fun", "Shopping", "Emergency"]);
    const row = Object.fromEntries(rows.map((r) => [r.group, r]));
    expect(row.Fun).toEqual({ group: "Fun", limit: 100, spent: 30, left: 70 });
    expect(row.Emergency).toEqual({ group: "Emergency", limit: 50, spent: 60, left: -10 });
    expect(row.Food).toEqual({ group: "Food", limit: undefined, spent: 1, left: 0 });
  });
});
