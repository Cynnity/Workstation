import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Check, Pencil, TrendingDown, TrendingUp } from "lucide-react";
import { formatCurrency } from "@/lib/budget";
import type { BudgetMonthMetrics } from "@/types/budget";

interface BudgetHeroProps {
  metrics: BudgetMonthMetrics;
  onUpdateIncome: (amount: number) => void;
}

const BAR_SPRING = {
  type: "spring" as const,
  stiffness: 240,
  damping: 30,
};

export function BudgetHero({ metrics, onUpdateIncome }: BudgetHeroProps) {
  const [editingIncome, setEditingIncome] = useState(false);
  const [incomeDraft, setIncomeDraft] = useState(
    String(metrics.predictedIncome),
  );

  useEffect(() => {
    setIncomeDraft(String(metrics.predictedIncome));
  }, [metrics.predictedIncome, metrics.monthKey]);

  function commitIncome() {
    const parsed = Number.parseFloat(incomeDraft);
    if (Number.isFinite(parsed) && parsed >= 0) {
      onUpdateIncome(Math.round(parsed * 100) / 100);
    } else {
      setIncomeDraft(String(metrics.predictedIncome));
    }
    setEditingIncome(false);
  }

  const isNegative = metrics.safeToSpend < 0;
  const billsPct = Math.round(metrics.billsRatio * 1000) / 10;
  const expPct = Math.round(metrics.expensesRatio * 1000) / 10;
  const safePct = Math.max(0, Math.round(metrics.safeRatio * 1000) / 10);

  return (
    <section
      className="relative overflow-hidden rounded-2xl border border-line/[0.09] p-5 sm:p-6"
      style={{ backgroundColor: "var(--bg-card)" }}
    >
      {/* Subtle top-edge highlight */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px opacity-70"
        style={{
          background:
            "linear-gradient(90deg, transparent 0%, rgb(var(--line-rgb) / 0.2) 50%, transparent 100%)",
        }}
      />

      {/* Ambient corner glow */}
      <div
        className="pointer-events-none absolute -top-24 -left-24 h-56 w-56 rounded-full opacity-20 blur-3xl transition-colors duration-500"
        style={{
          backgroundColor: isNegative ? "#d95b5b" : "var(--ws-accent)",
        }}
      />

      <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-medium tracking-wider text-ink-soft uppercase">
            <span>Safe to Spend</span>
            <span className="h-1 w-1 rounded-full bg-line/25" />
            <span className="text-ink-muted normal-case tracking-normal">
              Income minus auto-deducted bills &amp; spend
            </span>
          </div>

          <div className="mt-2 flex flex-wrap items-baseline gap-3">
            <motion.div
              key={`${metrics.monthKey}-${Math.round(metrics.safeToSpend)}`}
              initial={{ opacity: 0.6, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="font-mono text-4xl font-semibold tracking-tight sm:text-5xl"
              style={{ color: isNegative ? "var(--danger)" : "var(--text-primary)" }}
            >
              {formatCurrency(metrics.safeToSpend, true)}
            </motion.div>

            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[12px] font-medium"
              style={{
                backgroundColor: isNegative
                  ? "rgba(240, 128, 128, 0.14)"
                  : "var(--ws-accent-soft)",
                color: isNegative ? "var(--danger)" : "var(--ws-accent)",
              }}
            >
              {isNegative ? (
                <TrendingDown className="h-3.5 w-3.5" />
              ) : (
                <TrendingUp className="h-3.5 w-3.5" />
              )}
              {metrics.daysRemaining > 0
                ? `${formatCurrency(metrics.dailyPace, false)} / day`
                : "Month closed"}
            </span>
          </div>

          <p className="mt-1.5 text-[12px] text-ink-muted">
            {metrics.daysRemaining > 0
              ? `${metrics.daysRemaining} ${
                  metrics.daysRemaining === 1 ? "day" : "days"
                } remaining in this month (${metrics.daysInMonth} total)`
              : "Viewing a completed month archive"}
          </p>
        </div>

        {/* 3-metric inline summary */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:min-w-[420px]">
          {/* Predicted Income (inline editable) */}
          <div
            className="rounded-xl border border-line/[0.08] px-3.5 py-2.5"
            style={{ backgroundColor: "var(--bg-sidebar)" }}
          >
            <div className="flex items-center justify-between gap-2 text-[10px] font-medium tracking-wider text-ink-muted uppercase">
              <span>Income</span>
              {!editingIncome && (
                <button
                  type="button"
                  onClick={() => setEditingIncome(true)}
                  aria-label="Edit predicted income"
                  title="Edit predicted income"
                  className="text-ink-muted transition-colors hover:text-ink"
                >
                  <Pencil className="h-3 w-3" />
                </button>
              )}
            </div>
            {editingIncome ? (
              <div className="mt-1 flex items-center gap-1">
                <span className="font-mono text-sm text-ink-muted">$</span>
                <input
                  type="number"
                  inputMode="decimal"
                  aria-label="Predicted income"
                  min={0}
                  step="0.01"
                  autoFocus
                  value={incomeDraft}
                  onChange={(e) => setIncomeDraft(e.target.value)}
                  onBlur={commitIncome}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") commitIncome();
                    if (e.key === "Escape") {
                      setIncomeDraft(String(metrics.predictedIncome));
                      setEditingIncome(false);
                    }
                  }}
                  className="w-full bg-transparent font-mono text-base font-semibold text-ink outline-none"
                />
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    commitIncome();
                  }}
                  aria-label="Save predicted income"
                  className="rounded p-0.5 text-[var(--ws-accent)] hover:bg-line/[0.08]"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setEditingIncome(true)}
                className="mt-1 font-mono text-lg font-semibold text-ink transition-colors hover:text-[var(--ws-accent)]"
                title="Click to edit predicted income"
              >
                {formatCurrency(metrics.predictedIncome)}
              </button>
            )}
          </div>

          {/* Recurring Bills */}
          <div
            className="rounded-xl border border-line/[0.08] px-3.5 py-2.5"
            style={{ backgroundColor: "var(--bg-sidebar)" }}
          >
            <div className="text-[10px] font-medium tracking-wider text-ink-muted uppercase">
              Bills
            </div>
            <div className="mt-1 font-mono text-lg font-semibold text-[color-mix(in_srgb,#d4a574_var(--tint-ink),var(--tint-toward))]">
              -{formatCurrency(metrics.activeBillsTotal)}
            </div>
          </div>

          {/* Logged Expenses */}
          <div
            className="rounded-xl border border-line/[0.08] px-3.5 py-2.5"
            style={{ backgroundColor: "var(--bg-sidebar)" }}
          >
            <div className="text-[10px] font-medium tracking-wider text-ink-muted uppercase">
              Spent
            </div>
            <div className="mt-1 font-mono text-lg font-semibold text-ink-soft">
              -{formatCurrency(metrics.monthExpensesTotal, true)}
            </div>
          </div>
        </div>
      </div>

      {/* Stacked animated allocation bar */}
      <div className="relative mt-5 space-y-2">
        <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-line/[0.06]">
          <motion.div
            initial={false}
            animate={{ width: `${billsPct}%` }}
            transition={BAR_SPRING}
            className="h-full bg-[#d4a574]/85"
            title={`Recurring bills: ${billsPct}%`}
          />
          <motion.div
            initial={false}
            animate={{ width: `${expPct}%` }}
            transition={BAR_SPRING}
            className="h-full bg-ink/65"
            title={`Logged expenses: ${expPct}%`}
          />
          <motion.div
            initial={false}
            animate={{ width: `${safePct}%` }}
            transition={BAR_SPRING}
            className="h-full transition-colors duration-300"
            style={{ backgroundColor: "var(--ws-accent)" }}
            title={`Safe to spend: ${safePct}%`}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#d4a574]/85" />
              Bills ({Math.round(billsPct)}%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-ink/65" />
              Spent ({Math.round(expPct)}%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: "var(--ws-accent)" }}
              />
              Safe ({Math.round(safePct)}%)
            </span>
          </div>
          {metrics.inactiveBillsTotal > 0 && (
            <span className="text-[10px]">
              {formatCurrency(metrics.inactiveBillsTotal)} paused bills not
              deducted
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
