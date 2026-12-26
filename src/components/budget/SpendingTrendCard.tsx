import { useMemo, useState } from "react";
import {
  formatCurrency,
  formatMonthLabel,
  getMonthTotals,
  shiftMonthKey,
} from "@/lib/budget";
import type { BudgetCategory, ExpenseEntry, MonthKey } from "@/types/budget";

const MONTHS = 6;

interface SpendingTrendCardProps {
  expenses: ExpenseEntry[];
  categories: BudgetCategory[];
  selectedMonth: MonthKey;
  currentMonthKey: MonthKey;
  onSelectMonth: (month: MonthKey) => void;
}

function shortMonth(monthKey: MonthKey): string {
  const [y, m] = monthKey.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, {
    month: "short",
  });
}

function niceMax(value: number): number {
  if (value <= 0) return 100;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 4, 5, 10].find((s) => s * magnitude >= value) ?? 10;
  return step * magnitude;
}

/** Logged spending per month, with the open month picked out. */
export function SpendingTrendCard({
  expenses,
  categories,
  selectedMonth,
  currentMonthKey,
  onSelectMonth,
}: SpendingTrendCardProps) {
  const [hovered, setHovered] = useState<MonthKey | null>(null);

  const months = useMemo(() => {
    // Ends at the current month, sliding only to keep the open month in view
    const oldest = shiftMonthKey(currentMonthKey, 1 - MONTHS);
    const last =
      selectedMonth > currentMonthKey
        ? selectedMonth
        : selectedMonth < oldest
          ? shiftMonthKey(selectedMonth, MONTHS - 1)
          : currentMonthKey;
    return getMonthTotals({ expenses, categories }, last, MONTHS);
  }, [expenses, categories, selectedMonth, currentMonthKey]);

  const max = niceMax(Math.max(...months.map((m) => m.total)));
  const selected = months.find((m) => m.monthKey === selectedMonth);
  const previous = months.find(
    (m) => m.monthKey === shiftMonthKey(selectedMonth, -1),
  );
  const change =
    selected && previous && previous.total > 0
      ? selected.total - previous.total
      : null;

  return (
    <section
      className="rounded-2xl border border-white/[0.08] p-5"
      style={{ backgroundColor: "var(--bg-card)" }}
    >
      <h2 className="text-[14px] font-semibold tracking-tight text-[#ececea]">
        Spending by month
      </h2>
      <p className="text-[11px] text-ink-muted">
        {change === null || Math.abs(change) < 0.5
          ? "Logged expenses, without recurring bills."
          : `${formatMonthLabel(selectedMonth)}: ${formatCurrency(
              Math.abs(change),
            )} ${change > 0 ? "more" : "less"} than the month before${
              selectedMonth === currentMonthKey ? ", so far" : ""
            }.`}
      </p>

      <div className="mt-6 flex gap-2">
        <div
          aria-hidden="true"
          className="relative h-32 w-11 shrink-0 font-mono text-[10px] text-ink-muted tabular-nums"
        >
          {[1, 0.5, 0].map((f) => (
            <span
              key={f}
              className="absolute right-0 -translate-y-1/2"
              style={{ top: `${(1 - f) * 100}%` }}
            >
              {formatCurrency(max * f)}
            </span>
          ))}
        </div>

        <div className="min-w-0 flex-1">
          <div className="relative flex h-32">
            {[0, 50, 100].map((top) => (
              <div
                key={top}
                aria-hidden="true"
                className="absolute inset-x-0 h-px bg-white/[0.08]"
                style={{ top: `${top}%` }}
              />
            ))}
            {months.map((m, i) => {
              const active = m.monthKey === selectedMonth;
              const showTip = hovered === m.monthKey;
              const height = `${(m.total / max) * 100}%`;
              return (
                <button
                  key={m.monthKey}
                  type="button"
                  onClick={() => onSelectMonth(m.monthKey)}
                  onPointerEnter={() => setHovered(m.monthKey)}
                  onPointerLeave={() => setHovered(null)}
                  onFocus={() => setHovered(m.monthKey)}
                  onBlur={() => setHovered(null)}
                  aria-pressed={active}
                  aria-label={`${formatMonthLabel(m.monthKey)}: ${formatCurrency(m.total)}`}
                  className="group relative flex h-full min-w-0 flex-1 items-end justify-center rounded"
                >
                  <span
                    className="w-6 max-w-[70%] rounded-t transition-[height,filter] duration-300 group-hover:brightness-125"
                    style={{
                      height,
                      minHeight: m.total > 0 ? 2 : 0,
                      backgroundColor: active ? "var(--ws-accent)" : "#6a6a67",
                    }}
                  />
                  {active && !showTip && m.total > 0 && (
                    <span
                      className="absolute mb-1 text-[11px] font-semibold text-[#ececea]"
                      style={{ bottom: height }}
                    >
                      {formatCurrency(m.total)}
                    </span>
                  )}
                  {showTip && (
                    <span
                      className={`pointer-events-none absolute z-10 mb-1 rounded-lg border border-white/[0.14] bg-[#2a2a2c] px-2 py-1 text-left whitespace-nowrap shadow-lg ${
                        i === 0
                          ? "left-0"
                          : i === MONTHS - 1
                            ? "right-0"
                            : "left-1/2 -translate-x-1/2"
                      }`}
                      style={{ bottom: `min(${height}, 70%)` }}
                    >
                      <span className="block text-[12px] font-semibold text-[#ececea]">
                        {formatCurrency(m.total)}
                      </span>
                      <span className="block text-[10px] text-[#a1a19e]">
                        {m.topCategory
                          ? `Most on ${m.topCategory}`
                          : "Nothing logged"}
                      </span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div aria-hidden="true" className="mt-1.5 flex">
            {months.map((m) => (
              <span
                key={m.monthKey}
                className={`flex-1 text-center text-[11px] ${
                  m.monthKey === selectedMonth
                    ? "font-medium text-[#ececea]"
                    : "text-ink-muted"
                }`}
              >
                {shortMonth(m.monthKey)}
              </span>
            ))}
          </div>
        </div>
      </div>

      <details className="mt-3 text-[11px] text-[#a1a19e]">
        <summary className="cursor-pointer py-1 hover:text-[#ececea]">
          Show as table
        </summary>
        <table className="w-full text-left tabular-nums">
          <thead className="text-ink-muted">
            <tr>
              <th className="py-1 font-medium">Month</th>
              <th className="py-1 font-medium">Most on</th>
              <th className="py-1 text-right font-medium">Spent</th>
            </tr>
          </thead>
          <tbody>
            {[...months].reverse().map((m) => (
              <tr key={m.monthKey} className="border-t border-white/[0.06]">
                <td className="py-1">{formatMonthLabel(m.monthKey)}</td>
                <td className="py-1">{m.topCategory ?? "–"}</td>
                <td className="py-1 text-right text-[#ececea]">
                  {formatCurrency(m.total, true)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
