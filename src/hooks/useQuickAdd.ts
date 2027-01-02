import { useCallback, useMemo } from "react";
import { useToast } from "@/components/ToastProvider";
import { createCategoryGuesser } from "@/lib/csvImport";
import { formatCurrency } from "@/lib/budget";
import { requestNotifications } from "@/lib/notify";
import type { QuickEntry } from "@/lib/quickAdd";
import { guessTripCategory } from "@/lib/tripParser";
import { tripMoney } from "@/lib/tripPlace";
import { formatClock, formatDay } from "@/lib/when";
import type { useBudgetState } from "@/hooks/useBudgetState";
import type { useTrip } from "@/hooks/useTrip";
import type { useModuleRecords } from "@/hooks/useModuleRecords";

/** Files a typed entry in the right module and offers to take it back. */
export function useQuickAdd(
  budget: ReturnType<typeof useBudgetState>,
  records: ReturnType<typeof useModuleRecords>,
  trip: ReturnType<typeof useTrip>,
) {
  const { show } = useToast();
  const { categories, expenses } = budget.state;
  const guess = useMemo(
    () => createCategoryGuesser(categories, expenses),
    [categories, expenses],
  );
  const categoryOf = useCallback(
    (merchant: string) =>
      categories.find((c) => c.id === guess(merchant))?.name ?? "Other",
    [categories, guess],
  );

  const add = (entry: QuickEntry) => {
    const added = (message: string, detail: string, undo?: () => void) =>
      show({
        key: "undo",
        message,
        detail,
        durationMs: 8_000,
        ...(undo && { action: { label: "Undo", run: undo } }),
      });

    if (entry.kind === "note") {
      const item = records.captureNote(entry.text);
      added(
        "Saved to Journal",
        entry.text,
        item ? () => records.deleteItem("journal", item.id) : undefined,
      );
      return;
    }
    if (entry.kind === "expense") {
      const { merchant, amount, date } = entry;
      if (entry.currency !== "USD") {
        const id = trip.addExpense({
          title: merchant,
          amountJpy: amount,
          category: guessTripCategory(merchant),
          date,
        });
        added(
          `Logged ${tripMoney(amount, entry.currency)}`,
          `${merchant} · Trip budget`,
          () => trip.deleteExpense(id),
        );
        return;
      }
      const id = budget.addExpense({
        merchant,
        amount,
        date,
        categoryId: guess(merchant),
      });
      added(
        `Logged ${formatCurrency(amount, true)}`,
        `${merchant} · ${categoryOf(merchant)}`,
        id ? () => budget.deleteExpense(id) : undefined,
      );
      return;
    }
    const { kind: _, ...task } = entry;
    const item = records.createItem("planner", {
      ...task,
      tag: records.guessTag(task.title),
    });
    if (task.remindBefore !== undefined) void requestNotifications();
    added(
      `Added “${task.title}”`,
      `${formatDay(task.date)}${task.time ? `, ${formatClock(task.time)}` : ""}`,
      () => records.deleteItem("planner", item.id),
    );
  };

  return { add, categoryOf };
}
