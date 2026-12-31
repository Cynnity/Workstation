import { useMemo } from "react";
import { Coins } from "lucide-react";
import { useConfirm } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatMonthLabel, incomeSource } from "@/lib/budget";
import { monthPay } from "@/lib/pay";
import type { BudgetState, MonthKey } from "@/types/budget";
import type { ShiftsState } from "@/types/shifts";

/** Offers what the shifts bring in this month as the month's income. */
export function IncomeOffer({
  shifts,
  month,
  budget,
  onTake,
  quiet = false,
}: {
  shifts: ShiftsState;
  month: MonthKey;
  budget: BudgetState;
  onTake: (month: MonthKey, amount: number) => void;
  /** Says nothing when there's nothing to do, or when the income was typed in */
  quiet?: boolean;
}) {
  const confirm = useConfirm();
  const pay = useMemo(() => monthPay(shifts, month), [shifts, month]);
  if (!pay || pay.total <= 0) return null;

  const { total } = pay;
  const source = incomeSource(budget, month);
  const current = budget.monthlyIncomeByMonth[month];
  const same = current === total;
  if (quiet && (same || source === "typed")) return null;

  const name = formatMonthLabel(month);
  async function take() {
    if (source === "typed") {
      const ok = await confirm({
        title: `Replace your income for ${name}?`,
        description: `You typed ${formatCurrency(current, true)}. Your shifts add up to ${formatCurrency(total, true)}.`,
        confirmLabel: "Replace",
      });
      if (!ok) return;
    }
    onTake(month, total);
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-line/[0.08] bg-card px-4 py-3">
      <Coins className="h-4 w-4 shrink-0 text-[var(--ws-accent)]" />
      <p className="min-w-0 flex-1 basis-48 text-[12.5px] text-ink">
        {same
          ? `Your budget for ${name} uses this pay: ${formatCurrency(total, true)}.`
          : `Paydays in ${name} add up to about ${formatCurrency(total, true)}${pay.beforeTaxes ? " before taxes" : ""}.`}
        {pay.extras > 0 && ` ${formatCurrency(pay.extras, true)} in commission and bonuses isn’t included.`}
      </p>
      {!same && (
        <Button variant="outline" size="sm" onClick={() => void take()}>
          {source === "shifts" ? "Update income" : "Use as income"}
        </Button>
      )}
    </div>
  );
}
