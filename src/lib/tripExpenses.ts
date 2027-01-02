import { fileField } from "@/lib/fileText";
import { roundMoney } from "@/lib/tripPlace";
import type { TripExpense } from "@/types/trip";

/** An expense from a trip file, in the currency it was paid in */
export type ImportedExpense = Pick<TripExpense, "date" | "title" | "category"> &
  ({ amountJpy: number; amountUsd?: undefined } | { amountUsd: number; amountJpy?: undefined });

const FROM_FILE = "jpx-file-";
/** As it reads in a trip file, so an exported expense is recognised again */
const titleKey = (title: string) => fileField(title).toLowerCase();

/** Something paid in dollars costs the same dollars when the rate moves. */
export const expenseYen = (e: Pick<TripExpense, "amountJpy" | "amountUsd">, jpyPerUsd: number): number =>
  e.amountUsd === undefined ? e.amountJpy : e.amountUsd * jpyPerUsd;

/** Expenses in the file that were already logged by hand. Those stay as they are. */
export function loggedByHand(current: TripExpense[], incoming: ImportedExpense[]): ImportedExpense[] {
  const own = new Set(current.filter((e) => !e.id.startsWith(FROM_FILE)).map((e) => titleKey(e.title)));
  return incoming.filter((e) => own.has(titleKey(e.title)));
}

/** Importing again updates what came from a file, and never touches what was logged by hand. */
export function mergeExpenses(
  current: TripExpense[],
  incoming: ImportedExpense[],
  jpyPerUsd: number,
  currency = "JPY",
): TripExpense[] {
  const skipped = new Set(loggedByHand(current, incoming));
  const seen = new Map<string, number>();
  const updates = new Map<string, TripExpense>();
  for (const e of incoming) {
    if (skipped.has(e)) continue;
    const key = titleKey(e.title);
    const count = (seen.get(key) ?? 0) + 1;
    seen.set(key, count);
    const id = `${FROM_FILE}${key}${count > 1 ? `#${count}` : ""}`;
    updates.set(id, {
      id,
      date: e.date,
      title: e.title,
      category: e.category,
      // Devices that haven't updated yet only read the yen
      amountJpy: roundMoney(e.amountJpy ?? e.amountUsd * jpyPerUsd, currency),
      ...(e.amountUsd !== undefined && { amountUsd: e.amountUsd }),
      createdAt: current.find((c) => c.id === id)?.createdAt ?? Date.now(),
    });
  }
  const kept = current.map((e) => {
    const update = updates.get(e.id);
    updates.delete(e.id);
    return update ?? e;
  });
  return [...kept, ...updates.values()];
}
