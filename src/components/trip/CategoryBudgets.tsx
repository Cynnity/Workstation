import { useTripPlace } from "./tripPlaceContext";
import { getTodayDateKey } from "@/config/widgets";
import { isAtPlace } from "@/lib/tripPlace";
import { BUDGET_GROUPS, budgetRows } from "@/lib/tripBudget";
import type { TripBudgetGroup, TripDay, TripExpense } from "@/types/trip";

interface CategoryBudgetsProps {
  budgets: Partial<Record<TripBudgetGroup, number>>;
  totalBudgetUsd: number;
  expenses: TripExpense[];
  days: TripDay[];
  onSet: (group: TripBudgetGroup, usd: number | undefined) => void;
}

const dollars = (n: number) => `$${Math.abs(Math.round(n)).toLocaleString()}`;

export function CategoryBudgets({ budgets, totalBudgetUsd, expenses, days, onSet }: CategoryBudgetsProps) {
  const { place, rate } = useTripPlace();
  const rows = budgetRows(budgets, expenses, rate);
  const free = totalBudgetUsd - rows.reduce((sum, r) => sum + (r.limit ?? 0), 0);
  const today = getTodayDateKey();
  const daysLeft = days.filter((d) => d.date >= today && (!place.japan || d.stops.some((s) => isAtPlace(place, s)))).length;

  return (
    <section className="rounded-2xl border border-line/[0.08] p-4" style={{ backgroundColor: "var(--bg-card)" }}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="text-[14px] font-semibold text-ink">Budget by category</h3>
        <p className="text-[12px]" style={{ color: free < -0.5 ? "var(--danger)" : "var(--text-secondary)" }}>
          {free < -0.5
            ? `${dollars(free)} more than your budget`
            : free < 0.5
              ? "All of your budget is assigned"
              : `${dollars(free)} not assigned yet`}
        </p>
      </div>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map(({ group, limit, spent, left }, i) => {
          const { label, color, hint } = BUDGET_GROUPS[i];
          const over = limit !== undefined && left < -0.5;
          const used = limit ? Math.min(100, (spent / limit) * 100) : spent > 0 ? 100 : 0;
          return (
            <li key={group} className="rounded-xl border border-line/[0.06] bg-line/[0.02] px-3 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2 text-[13px] font-medium text-ink">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                  {label}
                </span>
                <label className="flex items-center gap-1 font-mono text-[13px] text-ink-soft">
                  $
                  <input
                    // Starts over when the amount changes elsewhere, such as an import
                    key={limit ?? "none"}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    defaultValue={limit ?? ""}
                    placeholder="0"
                    aria-label={`${label} budget in dollars`}
                    onBlur={(e) => {
                      const text = e.target.value.trim();
                      const usd = Number.parseFloat(text);
                      if (text === "" && !e.target.validity.badInput) onSet(group, undefined);
                      else if (usd >= 0) onSet(group, usd);
                      else e.target.value = String(limit ?? "");
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.currentTarget.blur();
                    }}
                    className="w-20 rounded-lg border border-line/[0.09] bg-canvas px-2 py-1 text-right text-ink outline-none"
                  />
                </label>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line/[0.07]">
                <div className="h-full rounded-full" style={{ width: `${used}%`, backgroundColor: over ? "var(--danger)" : color }} />
              </div>
              <div className="mt-1.5 flex justify-between gap-2 text-[12px]">
                <span className="text-ink-muted">{dollars(spent)} spent</span>
                {limit !== undefined && (
                  <span className="font-medium" style={{ color: over ? "var(--danger)" : "var(--text-primary)" }}>
                    {over ? `${dollars(left)} over` : `${dollars(left)} left`}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[11px] text-ink-muted">
                {group === "Food" && left > 0 && daysLeft > 0
                  ? `About ${dollars(left / daysLeft)} a day in ${place.name}`
                  : group === "Transit" && place.japan
                    ? `${hint}, Suica`
                    : hint}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
