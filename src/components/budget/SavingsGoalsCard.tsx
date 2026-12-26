import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { PiggyBank, Plus, Trash2, X } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { FIELD, LABEL } from "@/components/trip/formStyles";
import { Button } from "@/components/ui/button";
import { useTodayKey } from "@/hooks/useNow";
import { formatCurrency, savingPerMonth } from "@/lib/budget";
import { formatDay } from "@/lib/when";
import type { SavingsGoal } from "@/types/budget";

interface SavingsGoalsCardProps {
  goals: SavingsGoal[];
  onAdd: (goal: Omit<SavingsGoal, "id" | "saved">) => void;
  /** Negative to take money out again */
  onSave: (id: string, amount: number) => void;
  onDelete: (id: string) => void;
}

const toMoney = (text: string) => Math.round(Number.parseFloat(text) * 100) / 100;

function GoalRow({
  goal,
  onSave,
  onDelete,
}: {
  goal: SavingsGoal;
  onSave: (amount: number) => void;
  onDelete: () => void;
}) {
  const today = useTodayKey();
  const [amount, setAmount] = useState("");
  const value = toMoney(amount);
  const ratio = Math.min(1, goal.saved / goal.target);
  const reached = goal.saved >= goal.target;
  const monthly = savingPerMonth(goal, today);

  function move(sign: 1 | -1) {
    if (!(value > 0)) return;
    onSave(sign * value);
    setAmount("");
  }

  return (
    <li className="group py-3 first:pt-0 last:pb-0">
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 truncate text-[13px] font-medium text-ink">{goal.name}</p>
        <p className="shrink-0 text-[12px] text-ink-soft">
          <span className="font-medium text-ink">{formatCurrency(goal.saved)}</span> of{" "}
          {formatCurrency(goal.target)}
        </p>
      </div>
      <div
        role="progressbar"
        aria-label={goal.name}
        aria-valuenow={Math.round(ratio * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-2 h-2 overflow-hidden rounded-full bg-line/[0.08]"
      >
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${ratio * 100}%` }}
          transition={{ type: "spring", stiffness: 120, damping: 22 }}
          className="h-full rounded-full bg-[var(--ws-accent)]"
        />
      </div>
      <p className="mt-1.5 text-[12px] text-ink-soft">
        {reached
          ? "Reached. Well done."
          : monthly === null
            ? `${formatCurrency(goal.target - goal.saved)} to go`
            : `${formatCurrency(monthly)} a month gets you there by ${formatDay(goal.by!, today)}`}
      </p>
      <div className="mt-2 flex items-center gap-1.5">
        <input
          type="number"
          inputMode="decimal"
          min="0.01"
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && move(1)}
          placeholder="Amount"
          aria-label={`Amount for ${goal.name}`}
          className={`${FIELD} !w-28`}
        />
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!(value > 0)}
          onClick={() => move(1)}
          className="h-9 border-line/[0.12] bg-line/[0.04]"
        >
          Add
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={!(value > 0) || goal.saved === 0}
          onClick={() => move(-1)}
          className="h-9 text-ink-soft"
        >
          Take out
        </Button>
        <button
          type="button"
          onClick={onDelete}
          aria-label={`Delete ${goal.name}`}
          className="ml-auto flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted reveal-on-hover hover:text-danger"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </li>
  );
}

export function SavingsGoalsCard({ goals, onAdd, onSave, onDelete }: SavingsGoalsCardProps) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [by, setBy] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const amount = toMoney(target);
    if (!name.trim() || !(amount > 0)) return;
    onAdd({ name: name.trim(), target: amount, ...(by && { by }) });
    setName("");
    setTarget("");
    setBy("");
    setAdding(false);
  }

  return (
    <section
      className="rounded-2xl border border-line/[0.08] p-5"
      style={{ backgroundColor: "var(--bg-card)" }}
    >
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[14px] font-semibold tracking-tight text-ink">Savings goals</h2>
          <p className="text-[11px] text-ink-muted">
            Kept apart from your monthly budget
          </p>
        </div>
        <Button
          variant="outline"
          size="xs"
          onClick={() => setAdding((v) => !v)}
          className="gap-1 border-line/[0.1] bg-line/[0.04] text-ink hover:bg-line/[0.09]"
        >
          {adding ? <X className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
          {adding ? "Cancel" : "Add goal"}
        </Button>
      </div>

      <AnimatePresence initial={false}>
        {adding && (
          <motion.form
            onSubmit={submit}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="mb-4 space-y-2.5 rounded-xl border border-line/[0.09] bg-sidebar p-3">
              <div>
                <label htmlFor="goal-name" className={LABEL}>What for</label>
                <input
                  id="goal-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="New laptop"
                  className={FIELD}
                />
              </div>
              <div className="grid grid-cols-[2fr_3fr] gap-2">
                <div>
                  <label htmlFor="goal-target" className={LABEL}>Amount</label>
                  <input
                    id="goal-target"
                    required
                    type="number"
                    inputMode="decimal"
                    min="0.01"
                    step="0.01"
                    value={target}
                    onChange={(e) => setTarget(e.target.value)}
                    placeholder="1200"
                    className={FIELD}
                  />
                </div>
                <div>
                  <label htmlFor="goal-by" className={LABEL}>By (optional)</label>
                  <input
                    id="goal-by"
                    type="date"
                    value={by}
                    onChange={(e) => setBy(e.target.value)}
                    className={FIELD}
                  />
                </div>
              </div>
              <Button
                type="submit"
                size="sm"
                className="border-transparent bg-[var(--ws-accent)] text-on-accent hover:bg-[var(--ws-accent)] hover:opacity-90"
              >
                Save goal
              </Button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {goals.length === 0 ? (
        !adding && (
          <EmptyState
            icon={PiggyBank}
            title="No goals yet"
            hint="Add one to see how much to put aside each month."
          />
        )
      ) : (
        <ul className="divide-y divide-line/[0.07]">
          {goals.map((goal) => (
            <GoalRow
              key={goal.id}
              goal={goal}
              onSave={(amount) => onSave(goal.id, amount)}
              onDelete={() => onDelete(goal.id)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
