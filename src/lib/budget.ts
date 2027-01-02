import type {
  BudgetMonthMetrics,
  BudgetState,
  CategoryBreakdown,
  MonthKey,
  RecurringBill,
  SavingsGoal,
  ExpenseEntry,
} from "@/types/budget";

export function toMonthKey(date = new Date()): MonthKey {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}` as MonthKey;
}

export function shiftMonthKey(monthKey: MonthKey, delta: number): MonthKey {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return toMonthKey(d);
}

export function formatMonthLabel(monthKey: MonthKey): string {
  const [y, m] = monthKey.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
}

export function formatCurrency(amount: number, showCents = false): string {
  const abs = Math.abs(amount);
  const formatted = new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: showCents ? 2 : 0,
    maximumFractionDigits: showCents ? 2 : 0,
  }).format(abs);
  // Amounts that round to zero shouldn't read as "-$0"
  const roundsToZero = abs < (showCents ? 0.005 : 0.5);
  return amount < 0 && !roundsToZero ? `-${formatted}` : formatted;
}

/** What to put aside each month to reach a goal in time; null without a date. */
export function savingPerMonth(goal: SavingsGoal, today: string): number | null {
  if (!goal.by || goal.by <= today || goal.saved >= goal.target) return null;
  const months = (Date.parse(goal.by) - Date.parse(today)) / (86_400_000 * 30.44);
  return (goal.target - goal.saved) / Math.max(1, months);
}

export function formatDueDay(day: number): string {
  const j = day % 10;
  const k = day % 100;
  let suffix = "th";
  if (j === 1 && k !== 11) suffix = "st";
  else if (j === 2 && k !== 12) suffix = "nd";
  else if (j === 3 && k !== 13) suffix = "rd";
  return `${day}${suffix}`;
}

/* Ticking bills as paid. Their price already comes off the month, so this never changes what's safe to spend. */

export const isPaid = (bill: RecurringBill, monthKey: string) => Boolean(bill.paid?.[monthKey]);

export function togglePaid(bill: RecurringBill, monthKey: string): RecurringBill {
  const paid = { ...bill.paid };
  if (paid[monthKey]) delete paid[monthKey];
  else paid[monthKey] = true;
  return { ...bill, paid };
}

export function billsPaid(bills: RecurringBill[], monthKey: string): { paid: number; of: number; left: number } {
  const active = bills.filter((b) => b.active);
  const open = active.filter((b) => !isPaid(b, monthKey));
  return { paid: active.length - open.length, of: active.length, left: open.reduce((sum, b) => sum + b.amount, 0) };
}

/** Its day this month has passed and it isn't ticked. Earlier months are left alone. */
export const isLate = (bill: RecurringBill, monthKey: MonthKey, today: string) =>
  today.startsWith(monthKey) && !isPaid(bill, monthKey) && Number(today.slice(8)) > Math.min(bill.dueDay, getDaysInMonth(monthKey));

export function getDaysInMonth(monthKey: MonthKey): number {
  const [y, m] = monthKey.split("-").map(Number);
  return new Date(y, m, 0).getDate();
}

/** Income set for the month, else the most recent earlier month's, else the default. */
export function getPredictedIncome(
  state: BudgetState,
  monthKey: MonthKey,
): number {
  const latest = Object.keys(state.monthlyIncomeByMonth)
    .filter((key) => key <= monthKey)
    .sort()
    .pop();
  return latest ? state.monthlyIncomeByMonth[latest] : state.defaultIncome;
}

/** Where a month's own income came from. A number typed over the shifts' one counts as typed. */
export function incomeSource(state: BudgetState, monthKey: string): "none" | "typed" | "shifts" {
  const income = state.monthlyIncomeByMonth[monthKey];
  if (income === undefined) return "none";
  return state.incomeFromShifts?.[monthKey] === income ? "shifts" : "typed";
}

/** Takes a month's income over from the shifts. */
export function withShiftIncome(state: BudgetState, monthKey: string, amount: number): BudgetState {
  return {
    ...state,
    monthlyIncomeByMonth: { ...state.monthlyIncomeByMonth, [monthKey]: amount },
    incomeFromShifts: { ...state.incomeFromShifts, [monthKey]: amount },
  };
}

export function getMonthMetrics(
  state: BudgetState,
  monthKey: MonthKey,
  now = new Date(),
): BudgetMonthMetrics {
  const predictedIncome = getPredictedIncome(state, monthKey);

  const activeBillsTotal = state.recurringBills
    .filter((b) => b.active)
    .reduce((sum, b) => sum + b.amount, 0);

  const inactiveBillsTotal = state.recurringBills
    .filter((b) => !b.active)
    .reduce((sum, b) => sum + b.amount, 0);

  const monthExpenses = state.expenses
    .filter((e) => e.monthKey === monthKey)
    .sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : b.date.localeCompare(a.date)));

  const monthExpensesTotal = monthExpenses.reduce((sum, e) => sum + e.amount, 0);
  const safeToSpend = predictedIncome - activeBillsTotal - monthExpensesTotal;

  const daysInMonth = getDaysInMonth(monthKey);
  const currentMonthKey = toMonthKey(now);
  let daysRemaining: number;
  if (monthKey > currentMonthKey) {
    daysRemaining = daysInMonth;
  } else if (monthKey < currentMonthKey) {
    daysRemaining = 0;
  } else {
    daysRemaining = Math.max(1, daysInMonth - now.getDate() + 1);
  }

  const dailyPace = daysRemaining > 0 ? safeToSpend / daysRemaining : safeToSpend;
  const denom = Math.max(predictedIncome, 1);
  const billsRatio = Math.min(1, Math.max(0, activeBillsTotal / denom));
  const expensesRatio = Math.min(1 - billsRatio, Math.max(0, monthExpensesTotal / denom));
  const safeRatio = Math.max(0, 1 - billsRatio - expensesRatio);

  const categoryBreakdowns: CategoryBreakdown[] = state.categories.map(
    (category) => {
      const spent = monthExpenses
        .filter((e) => e.categoryId === category.id)
        .reduce((sum, e) => sum + e.amount, 0);
      const remaining = category.limit - spent;
      const ratio = category.limit > 0 ? spent / category.limit : spent > 0 ? 1 : 0;
      return {
        category,
        spent,
        limit: category.limit,
        remaining,
        ratio,
        overBudget: spent > category.limit,
      };
    },
  );

  return {
    monthKey,
    predictedIncome,
    activeBillsTotal,
    inactiveBillsTotal,
    monthExpensesTotal,
    safeToSpend,
    daysInMonth,
    daysRemaining,
    dailyPace,
    billsRatio,
    expensesRatio,
    safeRatio,
    categoryBreakdowns,
    monthExpenses,
  };
}

export function createStarterBudgetState(now = new Date()): BudgetState {
  const monthKey = toMonthKey(now);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const day = (d: number) => `${y}-${m}-${String(Math.min(d, now.getDate())).padStart(2, "0")}`;

  return {
    version: 1,
    defaultIncome: 3800,
    monthlyIncomeByMonth: {
      [monthKey]: 3800,
    },
    categories: [
      { id: "groceries", name: "Groceries", limit: 420, color: "#62b587" },
      { id: "dining", name: "Dining & Coffee", limit: 260, color: "#d99b43" },
      { id: "transport", name: "Transport", limit: 180, color: "#5fa8c9" },
      { id: "shopping", name: "Shopping", limit: 240, color: "#a98fd1" },
      { id: "fun", name: "Fun & Media", limit: 150, color: "#d4735a" },
    ],
    recurringBills: [
      { id: "bill-rent", name: "Rent", amount: 1150, dueDay: 1, categoryId: "transport", active: true },
      { id: "bill-utilities", name: "Internet & Electric", amount: 135, dueDay: 8, categoryId: "transport", active: true },
      { id: "bill-phone", name: "Mobile Plan", amount: 45, dueDay: 12, categoryId: "transport", active: true },
      { id: "bill-gym", name: "Gym Membership", amount: 40, dueDay: 15, categoryId: "fun", active: true },
      { id: "bill-spotify", name: "Spotify Duo", amount: 17, dueDay: 20, categoryId: "fun", active: true },
    ],
    expenses: [
      {
        id: "exp-1",
        monthKey,
        amount: 68.4,
        merchant: "Trader Joe's",
        categoryId: "groceries",
        date: day(Math.max(1, now.getDate() - 1)),
        createdAt: now.getTime() - 86_400_000,
      },
      {
        id: "exp-2",
        monthKey,
        amount: 14.5,
        merchant: "Blue Bottle Coffee",
        categoryId: "dining",
        date: day(now.getDate()),
        createdAt: now.getTime() - 3_600_000 * 4,
      },
      {
        id: "exp-3",
        monthKey,
        amount: 42.0,
        merchant: "Metro Pass Reload",
        categoryId: "transport",
        date: day(Math.max(1, now.getDate() - 3)),
        createdAt: now.getTime() - 86_400_000 * 3,
      },
      {
        id: "exp-4",
        monthKey,
        amount: 54.99,
        merchant: "Desk Mat",
        categoryId: "shopping",
        date: day(Math.max(1, now.getDate() - 2)),
        createdAt: now.getTime() - 86_400_000 * 2,
      },
    ],
    updatedAt: now.getTime(),
  };
}

export const CATEGORY_COLOR_SWATCHES = [
  "#62b587",
  "#d99b43",
  "#5fa8c9",
  "#a98fd1",
  "#d4735a",
  "#d47c9b",
];

export interface MonthTotal {
  monthKey: MonthKey;
  total: number;
  /** Category with the most spending, if there was any */
  topCategory: string | null;
}

/** Where most of the money went, or null without expenses. */
export function topCategoryId(expenses: Pick<ExpenseEntry, "categoryId" | "amount">[]): string | null {
  const totals = new Map<string, number>();
  for (const e of expenses) totals.set(e.categoryId, (totals.get(e.categoryId) ?? 0) + e.amount);
  return [...totals].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/** Logged expenses for each of the `count` months up to and including `last`. */
export function getMonthTotals(
  state: Pick<BudgetState, "expenses" | "categories">,
  last: MonthKey,
  count: number,
): MonthTotal[] {
  return Array.from({ length: count }, (_, i) => {
    const monthKey = shiftMonthKey(last, i - count + 1);
    const expenses = state.expenses.filter((e) => e.monthKey === monthKey);
    const top = topCategoryId(expenses);
    return {
      monthKey,
      total: expenses.reduce((sum, e) => sum + e.amount, 0),
      topCategory: top
        ? (state.categories.find((c) => c.id === top)?.name ?? "Other")
        : null,
    };
  });
}
