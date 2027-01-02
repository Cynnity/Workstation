import { useTripPlace } from "./tripPlaceContext";
import { useState } from "react";
import { motion } from "motion/react";
import { Check, Pencil, Plus, Trash2, Wallet } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { getTodayDateKey } from "@/config/widgets";
import { expenseYen } from "@/lib/tripExpenses";
import {
  ALL_EXPENSE_CATEGORIES,
  TRIP_CATEGORY_COLORS,
  type TripState,
  type TripBudgetGroup,
  type TripDay,
  type TripExpense,
  type TripExpenseCategory,
} from "@/types/trip";
import { CategoryBudgets } from "./CategoryBudgets";
import { formatDay } from "@/lib/when";

interface TripBudgetPanelProps {
  totalBudgetUsd: number;
  jpyPerUsd: number;
  stats: {
    plannedJpy: number;
    plannedUsd: number;
    spentJpy: number;
    spentUsd: number;
    totalBudgetJpy: number;
    remainingJpy: number;
    remainingUsd: number;
    perDaySafeJpy: number;
    perDaySafeUsd: number;
    spentRatio: number;
    plannedRatio: number;
  };
  expenses: TripExpense[];
  days: TripDay[];
  categoryBudgets: TripState["categoryBudgets"];
  onSetCategoryBudget: (group: TripBudgetGroup, usd: number | undefined) => void;
  onSetBudgetUsd: (usd: number) => void;
  onAddExpense: (input: {
    title: string;
    amountJpy: number;
    category: TripExpenseCategory;
    date: string;
  }) => void;
  onDeleteExpense: (id: string) => void;
}

export function TripBudgetPanel({
  totalBudgetUsd,
  jpyPerUsd,
  stats,
  expenses,
  days,
  categoryBudgets,
  onSetCategoryBudget,
  onSetBudgetUsd,
  onAddExpense,
  onDeleteExpense,
}: TripBudgetPanelProps) {
  const { place, symbol, word, cents, money, inUsd } = useTripPlace();
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState(String(totalBudgetUsd));
  const [title, setTitle] = useState("");
  const [amountJpy, setAmountJpy] = useState("");
  const [category, setCategory] = useState<TripExpenseCategory>("Food");
  const [date, setDate] = useState(getTodayDateKey());

  function commitBudget() {
    const parsed = Number.parseFloat(budgetDraft);
    if (Number.isFinite(parsed) && parsed >= 0) {
      onSetBudgetUsd(parsed);
    } else {
      setBudgetDraft(String(totalBudgetUsd));
    }
    setEditingBudget(false);
  }

  function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    const amount = Number.parseFloat(amountJpy);
    if (!Number.isFinite(amount) || amount <= 0) return;
    onAddExpense({
      title: title.trim() || `${category} Expense`,
      amountJpy: amount,
      category,
      date,
    });
    setTitle("");
    setAmountJpy("");
  }

  const isOver = stats.remainingJpy < 0;
  const spentPct = Math.min(100, Math.round(stats.spentRatio * 100));
  const plannedPct = Math.min(100 - spentPct, Math.round(stats.plannedRatio * 100));

  return (
    <div className="space-y-4">
      {/* Hero Budget Card */}
      <section
        className="rounded-2xl border border-line/[0.09] p-5"
        style={{ backgroundColor: "var(--bg-card)" }}
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="text-[11px] font-medium tracking-wider text-ink-soft uppercase">
              Remaining {place.name} Budget
              {place.currency !== "USD" && ` (1 USD ≈ ${symbol}${jpyPerUsd.toFixed(place.japan ? 1 : jpyPerUsd < 10 ? 2 : 1)})`}
            </div>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-3">
              <span
                className="font-mono text-3xl font-bold tracking-tight sm:text-4xl"
                style={{ color: isOver ? "var(--danger)" : "var(--text-primary)" }}
              >
                {isOver ? "-" : ""}${Math.abs(Math.round(stats.remainingUsd)).toLocaleString()}
              </span>
              {place.currency !== "USD" && (
                <span className="font-mono text-lg text-ink-soft">{money(Math.abs(stats.remainingJpy))}</span>
              )}
              <span
                className="rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium"
                style={{
                  backgroundColor: isOver
                    ? "rgba(240,128,128,0.14)"
                    : "var(--ws-accent-soft)",
                  color: isOver ? "var(--danger)" : "var(--ws-accent)",
                }}
              >
                {money(Math.max(0, stats.perDaySafeJpy))} / day safe
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div
              className="rounded-xl border border-line/[0.08] px-3 py-2"
              style={{ backgroundColor: "var(--bg-sidebar)" }}
            >
              <div className="flex items-center justify-between text-[11px] text-ink-muted uppercase">
                <span>Cap</span>
                {!editingBudget && (
                  <button
                    type="button"
                    onClick={() => {
                      setBudgetDraft(String(totalBudgetUsd));
                      setEditingBudget(true);
                    }}
                    aria-label={`Edit ${place.name} trip budget`}
                    className="relative before:absolute before:-inset-2.5"
                  >
                    <Pencil className="h-2.5 w-2.5 hover:text-ink" />
                  </button>
                )}
              </div>
              {editingBudget ? (
                <div className="mt-0.5 flex items-center gap-1">
                  <input
                    type="number"
                    inputMode="decimal"
                    aria-label={`${place.name} trip budget in dollars`}
                    autoFocus
                    min={0}
                    value={budgetDraft}
                    onChange={(e) => setBudgetDraft(e.target.value)}
                    onBlur={commitBudget}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") commitBudget();
                      if (e.key === "Escape") setEditingBudget(false);
                    }}
                    className="w-16 bg-transparent font-mono text-sm font-semibold text-ink outline-none"
                  />
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      commitBudget();
                    }}
                    aria-label="Save trip budget"
                    className="text-[var(--ws-accent)]"
                  >
                    <Check className="h-3 w-3" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setBudgetDraft(String(totalBudgetUsd));
                    setEditingBudget(true);
                  }}
                  className="mt-0.5 font-mono text-sm font-semibold text-ink"
                >
                  ${totalBudgetUsd.toLocaleString()}
                </button>
              )}
            </div>

            <div
              className="rounded-xl border border-line/[0.08] px-3 py-2"
              style={{ backgroundColor: "var(--bg-sidebar)" }}
            >
              <div className="text-[11px] text-ink-muted uppercase">Planned</div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-[color-mix(in_srgb,#d99b43_var(--tint-ink),var(--tint-toward))]">
                ${Math.round(stats.plannedUsd).toLocaleString()}
              </div>
            </div>

            <div
              className="rounded-xl border border-line/[0.08] px-3 py-2"
              style={{ backgroundColor: "var(--bg-sidebar)" }}
            >
              <div className="text-[11px] text-ink-muted uppercase">Spent</div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-ink">
                ${Math.round(stats.spentUsd).toLocaleString()}
              </div>
            </div>
          </div>
        </div>

        {/* Stacked bar */}
        <div className="mt-4 flex h-2.5 w-full overflow-hidden rounded-full bg-line/[0.07]">
          <motion.div
            initial={false}
            animate={{ width: `${spentPct}%` }}
            className="h-full"
            style={{ backgroundColor: isOver ? "var(--danger)" : "var(--ws-accent)" }}
          />
          <motion.div
            initial={false}
            animate={{ width: `${plannedPct}%` }}
            className="h-full bg-[#d99b43]/55"
          />
        </div>
        <div className="mt-2 flex flex-wrap gap-4 text-[11px] text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: "var(--ws-accent)" }}
            />
            Actual spent ({spentPct}%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#d99b43]/55" />
            Itinerary est. ({money(stats.plannedJpy)})
          </span>
        </div>
      </section>

      <CategoryBudgets
        budgets={categoryBudgets ?? {}}
        totalBudgetUsd={totalBudgetUsd}
        expenses={expenses}
        days={days}
        onSet={onSetCategoryBudget}
      />

      {/* Log Expense + History */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <form
          onSubmit={handleAddExpense}
          className="space-y-2.5 rounded-2xl border border-line/[0.08] p-4 lg:col-span-5"
          style={{ backgroundColor: "var(--bg-card)" }}
        >
          <h3 className="text-[14px] font-semibold text-ink">
            Log {place.name} Expense ({symbol})
          </h3>
          <div className="grid grid-cols-5 gap-2">
            <div className="relative col-span-2">
              <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 font-mono text-[12px] text-ink-muted">
                {symbol}
              </span>
              <input
                type="number"
                inputMode={cents ? "decimal" : "numeric"}
                required
                min={cents ? 0.01 : 1}
                step={cents ? "any" : 1}
                value={amountJpy}
                onChange={(e) => setAmountJpy(e.target.value)}
                placeholder={cents ? "15" : "1500"}
                aria-label={`Amount in ${word}`}
                style={{ paddingLeft: `${1.05 + symbol.length * 0.5}rem` }}
                className="w-full rounded-lg border border-line/[0.09] bg-canvas py-2 pr-2 font-mono text-[13px] text-ink outline-none"
              />
            </div>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={place.japan ? "Ichiran, Suica, 7-Eleven…" : "Lunch, tickets, taxi…"}
              aria-label="What it was for"
              className="col-span-3 rounded-lg border border-line/[0.09] bg-canvas px-2.5 py-2 text-[12px] text-ink placeholder:text-ink-muted outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as TripExpenseCategory)}
              aria-label="Category"
              className="rounded-lg border border-line/[0.09] bg-canvas px-2.5 py-2 text-[12px] text-ink"
            >
              {ALL_EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              aria-label="Date"
              className="rounded-lg border border-line/[0.09] bg-canvas px-2 py-2 font-mono text-[12px] text-ink"
            />
          </div>
          <Button variant="accent" type="submit" className="w-full">
            <Plus className="h-4 w-4" />
            Add Expense
            {Number.parseFloat(amountJpy) > 0 && place.currency !== "USD" && ` (~${inUsd(Number.parseFloat(amountJpy), false)})`}
          </Button>
        </form>

        <section
          className="rounded-2xl border border-line/[0.08] p-4 lg:col-span-7"
          style={{ backgroundColor: "var(--bg-card)" }}
        >
          <h3 className="mb-3 text-[14px] font-semibold text-ink">
            Trip Expenses ({expenses.length})
          </h3>
          {expenses.length === 0 ? (
            <EmptyState
              icon={Wallet}
              title="Nothing spent yet"
              hint={`Log what you pay in ${word} and see what’s left per day.`}
            />
          ) : (
            <div className="space-y-1.5">
              {expenses.map((exp) => (
                <div
                  key={exp.id}
                  className="group flex items-center justify-between gap-3 rounded-xl border border-line/[0.06] bg-line/[0.02] px-3 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor: TRIP_CATEGORY_COLORS[exp.category],
                      }}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-medium text-ink">
                        {exp.title}
                      </div>
                      <div className="text-[11px] text-ink-muted">
                        {exp.category}
                        {exp.date && ` · ${formatDay(exp.date)}`}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <div className="text-right font-mono">
                      <div className="text-[12px] font-semibold text-ink">
                        {money(expenseYen(exp, jpyPerUsd))}
                      </div>
                      <div className="text-[11px] text-ink-muted">
                        {inUsd(expenseYen(exp, jpyPerUsd))}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteExpense(exp.id)}
                      aria-label={`Delete ${exp.title}`}
                      className="rounded p-1 text-ink-muted reveal-on-hover transition-opacity hover:bg-red-500/15 hover:text-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
