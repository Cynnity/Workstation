import { expenseYen } from "@/lib/tripExpenses";
import type { TripBudgetGroup, TripExpense, TripExpenseCategory } from "@/types/trip";

/** In the order they are shown */
export const BUDGET_GROUPS: { group: TripBudgetGroup; label: string; color: string; hint: string; matches: RegExp }[] = [
  { group: "Hotel", label: "Hotels", color: "#a98fd1", hint: "Every place you stay", matches: /^(hotels?|stays?|lodging)$/i },
  { group: "Transit", label: "Flights & trains", color: "#5fa8c9", hint: "Flights, trains, buses, Suica", matches: /^(transit|transport(ation)?|flights?|trains?)$/i },
  { group: "Food", label: "Food", color: "#d99b43", hint: "Meals, snacks, drinks", matches: /^(food|meals?)$/i },
  { group: "Fun", label: "Fun", color: "#d4735a", hint: "Sightseeing and activities", matches: /^(fun|sightseeing|activity|activities)$/i },
  { group: "Shopping", label: "Shopping", color: "#62b587", hint: "Gifts, collecting, clothes", matches: /^(shopping|gifts?)$/i },
  { group: "Emergency", label: "Emergency", color: "#c2565f", hint: "Only if something goes wrong", matches: /^emergency$/i },
];

export const budgetGroup = (name: string): TripBudgetGroup | undefined =>
  BUDGET_GROUPS.find((g) => g.matches.test(name.trim()))?.group;

const groupOf = (category: TripExpenseCategory): TripBudgetGroup =>
  category === "Sightseeing" || category === "Activity" ? "Fun" : category;

/** What was set aside, spent and left in USD, for each part of the trip */
export function budgetRows(
  budgets: Partial<Record<TripBudgetGroup, number>>,
  expenses: TripExpense[],
  jpyPerUsd: number,
): { group: TripBudgetGroup; limit?: number; spent: number; left: number }[] {
  return BUDGET_GROUPS.map(({ group }) => {
    const limit = budgets[group];
    const spent =
      expenses
        .filter((e) => groupOf(e.category) === group)
        .reduce((sum, e) => sum + expenseYen(e, jpyPerUsd), 0) / jpyPerUsd;
    return { group, limit, spent, left: limit === undefined ? 0 : limit - spent };
  });
}
