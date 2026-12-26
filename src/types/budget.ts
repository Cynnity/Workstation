export type MonthKey = `${number}-${string}`;

export interface BudgetCategory {
  id: string;
  name: string;
  limit: number;
  color: string;
}

export interface RecurringBill {
  id: string;
  name: string;
  amount: number;
  /** Day of month (1-28/31) */
  dueDay: number;
  categoryId: string;
  active: boolean;
}

export interface ExpenseEntry {
  id: string;
  monthKey: MonthKey;
  amount: number;
  merchant: string;
  categoryId: string;
  /** YYYY-MM-DD */
  date: string;
  note?: string;
  createdAt: number;
}

export interface BudgetState {
  version: 1;
  defaultIncome: number;
  monthlyIncomeByMonth: Record<string, number>;
  categories: BudgetCategory[];
  recurringBills: RecurringBill[];
  expenses: ExpenseEntry[];
  updatedAt: number;
}

export interface CategoryBreakdown {
  category: BudgetCategory;
  spent: number;
  limit: number;
  remaining: number;
  ratio: number;
  overBudget: boolean;
}

export interface BudgetMonthMetrics {
  monthKey: MonthKey;
  predictedIncome: number;
  activeBillsTotal: number;
  inactiveBillsTotal: number;
  monthExpensesTotal: number;
  safeToSpend: number;
  daysInMonth: number;
  daysRemaining: number;
  dailyPace: number;
  billsRatio: number;
  expensesRatio: number;
  safeRatio: number;
  categoryBreakdowns: CategoryBreakdown[];
  monthExpenses: ExpenseEntry[];
}
