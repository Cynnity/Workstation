import { useState } from "react";
import { Plus, ReceiptText } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getTodayDateKey } from "@/config/widgets";
import type { BudgetCategory } from "@/types/budget";

interface QuickLogExpenseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: BudgetCategory[];
  onLogExpense: (input: {
    amount: number;
    merchant: string;
    categoryId: string;
    date: string;
  }) => void;
}

export function QuickLogExpenseDialog({
  open,
  onOpenChange,
  categories,
  onLogExpense,
}: QuickLogExpenseDialogProps) {
  const [amount, setAmount] = useState("");
  const [merchant, setMerchant] = useState("");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "general");
  const [date, setDate] = useState(getTodayDateKey());

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = Number.parseFloat(amount);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    onLogExpense({
      amount: Math.round(parsed * 100) / 100,
      merchant: merchant.trim() || "Quick Expense",
      categoryId: categoryId || categories[0]?.id || "general",
      date,
    });
    setAmount("");
    setMerchant("");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-white/[0.1] bg-[#191919] text-[#ececea] sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <ReceiptText
              className="h-4 w-4"
              style={{ color: "var(--ws-accent)" }}
            />
            Quick Log Expense
          </DialogTitle>
          <DialogDescription className="text-[#a1a19e]">
            Instantly deducts from Safe to Spend without leaving your tab.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-mono text-sm text-[#6e6e6b]">
              $
            </span>
            <input
              type="number"
              inputMode="decimal"
              required
              autoFocus
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full rounded-lg border border-white/[0.12] bg-[#141414] py-2.5 pr-3 pl-7 font-mono text-lg font-semibold text-[#ececea] outline-none"
            />
          </div>

          <input
            type="text"
            value={merchant}
            onChange={(e) => setMerchant(e.target.value)}
            placeholder="Merchant or description"
            className="w-full rounded-lg border border-white/[0.1] bg-[#141414] px-3 py-2 text-[13px] text-[#ececea] placeholder:text-[#6e6e6b] outline-none"
          />

          <div className="grid grid-cols-2 gap-2">
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="rounded-lg border border-white/[0.1] bg-[#141414] px-2.5 py-2 text-[12px] text-[#ececea]"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-lg border border-white/[0.1] bg-[#141414] px-2.5 py-2 font-mono text-[12px] text-[#ececea]"
            />
          </div>

          <Button
            type="submit"
            className="w-full gap-1.5 border-transparent text-[#141414]"
            style={{ backgroundColor: "var(--ws-accent)" }}
          >
            <Plus className="h-4 w-4" />
            Log Expense
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
