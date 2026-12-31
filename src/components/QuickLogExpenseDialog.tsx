import { ReceiptText } from "lucide-react";
import { ExpenseForm, type NewExpense } from "@/components/budget/ExpenseForm";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getTodayDateKey } from "@/config/widgets";
import type { BudgetCategory } from "@/types/budget";

export function QuickLogExpenseDialog({
  open,
  onOpenChange,
  categories,
  onLogExpense,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: BudgetCategory[];
  onLogExpense: (expense: NewExpense) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <ReceiptText className="h-4 w-4 text-[var(--ws-accent)]" />
            Quick Log Expense
          </DialogTitle>
          <DialogDescription className="text-ink-soft">
            Instantly deducts from Safe to Spend without leaving your tab.
          </DialogDescription>
        </DialogHeader>
        <ExpenseForm
          categories={categories}
          defaultDate={getTodayDateKey()}
          autoFocus
          onLog={(expense) => {
            onLogExpense(expense);
            onOpenChange(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
