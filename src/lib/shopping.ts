import { pictureFiles, shrinkPicture } from "@/lib/pictures";
import { roundMoney } from "@/lib/tripPlace";
import type { ShoppingItem } from "@/types/shopping";
import type { TripExpense } from "@/types/trip";

export const shoppingPhotos = pictureFiles("shopping-photo");

export const readShoppingPhoto = (file: Blob) =>
  shrinkPicture(file, {
    idPrefix: "pic",
    maxSide: 1000,
    quality: 0.8,
    problem: "That picture can't be opened. Try another one.",
  });

/** The same on every device, so buying it on two of them logs one expense */
const purchaseId = (item: ShoppingItem) => `jpx-shop-${item.id}`;

export const purchaseOf = (item: ShoppingItem, expenses: TripExpense[]) =>
  expenses.find((e) => e.id === purchaseId(item));

export function purchaseExpense(item: ShoppingItem, paidJpy: number, date: string, dayId?: string, currency = "JPY"): TripExpense {
  return {
    id: purchaseId(item),
    date,
    title: item.quantity > 1 ? `${item.name} ×${item.quantity}` : item.name,
    category: "Shopping",
    amountJpy: Math.max(0, roundMoney(paidJpy, currency)),
    dayId,
    createdAt: Date.now(),
  };
}

/** Adds the expense, or replaces the one with the same id. */
export const withExpense = (expenses: TripExpense[], expense: TripExpense) => [
  expense,
  ...expenses.filter((e) => e.id !== expense.id),
];

export const expectedJpy = (item: ShoppingItem) => (item.priceJpy ?? 0) * item.quantity;

export function shoppingSummary(items: ShoppingItem[], expenses: TripExpense[]) {
  const toBuy: ShoppingItem[] = [];
  const bought: { item: ShoppingItem; expense: TripExpense }[] = [];
  for (const item of items) {
    const expense = purchaseOf(item, expenses);
    if (expense) bought.push({ item, expense });
    else toBuy.push(item);
  }
  return {
    toBuy,
    bought,
    totalJpy: toBuy.reduce((sum, i) => sum + expectedJpy(i), 0),
    unpriced: toBuy.filter((i) => i.priceJpy === undefined).length,
  };
}

/** Items from before there were other trips belong to Japan. */
export const shoppingFor = (items: ShoppingItem[], tripId: string) => items.filter((i) => (i.tripId ?? "japan") === tripId);

export const storeKey = (store: string) => store.trim().toLowerCase();

/** Stores by name, then what has none yet. */
export function byStore(items: ShoppingItem[]): { key: string; store: string; items: ShoppingItem[] }[] {
  const groups = new Map<string, { key: string; store: string; items: ShoppingItem[] }>();
  for (const item of items) {
    const key = storeKey(item.store);
    const group = groups.get(key) ?? { key, store: item.store.trim(), items: [] };
    group.items.push(item);
    groups.set(key, group);
  }
  return [...groups.values()].sort(
    (a, b) => Number(!a.key) - Number(!b.key) || a.store.localeCompare(b.store),
  );
}
