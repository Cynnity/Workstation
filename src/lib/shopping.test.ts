import { describe, expect, it } from "vitest";
import type { ShoppingItem, ShoppingState } from "@/types/shopping";
import type { JapanTripState, TripExpense } from "@/types/trip";
import { byStore, purchaseOf, purchaseExpense, shoppingSummary, withExpense } from "./shopping";
import { mergeFile, serializeJson } from "./sync/merge";

const item = (id: string, patch: Partial<ShoppingItem> = {}): ShoppingItem => ({
  id, name: `Item ${id}`, store: "", quantity: 1, createdAt: 1, ...patch,
});
const coffee: TripExpense = {
  id: "jpx-9", date: "2030-05-01", title: "Coffee", category: "Food", amountJpy: 400, createdAt: 1,
};

describe("the shopping list", () => {
  it("adds up what is still to buy, times the quantity", () => {
    const items = [item("a", { priceJpy: 1500, quantity: 2 }), item("b", { priceJpy: 800 })];
    expect(shoppingSummary(items, []).totalJpy).toBe(3800);
  });

  it("leaves bought things out of the total", () => {
    const [a, b] = [item("a", { priceJpy: 1500 }), item("b", { priceJpy: 800 })];
    const summary = shoppingSummary([a, b], [purchaseExpense(a, 1400, "2030-05-01")]);
    expect(summary.toBuy).toEqual([b]);
    expect(summary.bought.map((x) => x.item)).toEqual([a]);
    expect(summary.totalJpy).toBe(800);
  });

  it("counts things without a price", () => {
    expect(shoppingSummary([item("a"), item("b", { priceJpy: 0 })], []).unpriced).toBe(1);
  });

  it("groups the same store written differently, with no store last", () => {
    const groups = byStore([item("a"), item("b", { store: "Mandarake" }), item("c", { store: " mandarake " })]);
    expect(groups.map((g) => [g.store, g.items.map((i) => i.id)])).toEqual([
      ["Mandarake", ["b", "c"]],
      ["", ["a"]],
    ]);
  });
});

describe("buying something", () => {
  it("logs a Shopping expense with the price that was paid", () => {
    expect(purchaseExpense(item("a", { name: "Figure", quantity: 2 }), 2980.4, "2030-05-01", "day-1")).toMatchObject({
      title: "Figure ×2", category: "Shopping", amountJpy: 2980, date: "2030-05-01", dayId: "day-1",
    });
  });

  it("twice keeps one expense, with the last price", () => {
    const a = item("a");
    const once = withExpense([coffee], purchaseExpense(a, 1000, "2030-05-01"));
    const twice = withExpense(once, purchaseExpense(a, 900, "2030-05-02"));
    expect(twice).toHaveLength(2);
    expect(purchaseOf(a, twice)?.amountJpy).toBe(900);
  });

  it("is undone when its expense is deleted in Budget", () => {
    const a = item("a");
    const expenses = withExpense([coffee], purchaseExpense(a, 1000, "2030-05-01"));
    expect(shoppingSummary([a], expenses.filter((e) => e === coffee)).toBuy).toEqual([a]);
  });

  it("on two devices at once logs one expense after they sync", () => {
    const a = item("a", { priceJpy: 1000 });
    const trip = { version: 1, expenses: [coffee], updatedAt: 1 } as unknown as JapanTripState;
    const buy = (paid: number, at: number) =>
      ({ ...trip, expenses: withExpense(trip.expenses, { ...purchaseExpense(a, paid, "2030-05-01"), createdAt: at }), updatedAt: at });
    const merged = JSON.parse(
      mergeFile("data/japan-trip.json", serializeJson(trip), serializeJson(buy(1000, 2)), serializeJson(buy(900, 3))),
    ) as JapanTripState;
    expect(merged.expenses).toHaveLength(2);
    expect(purchaseOf(a, merged.expenses)?.amountJpy).toBe(900);
  });

  it("keeps items added on two devices at once", () => {
    const base: ShoppingState = { version: 1, updatedAt: 1, items: [item("a")] };
    const add = (id: string, at: number) => ({ ...base, items: [...base.items, item(id)], updatedAt: at });
    const merged = JSON.parse(
      mergeFile("data/shopping.json", serializeJson(base), serializeJson(add("b", 2)), serializeJson(add("c", 3))),
    ) as ShoppingState;
    expect(merged.items.map((i) => i.id).sort()).toEqual(["a", "b", "c"]);
  });
});
