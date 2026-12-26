import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CATEGORY_COLOR_SWATCHES, formatCurrency } from "@/lib/budget";
import type { CategoryBreakdown } from "@/types/budget";

interface CategoryBudgetsCardProps {
  breakdowns: CategoryBreakdown[];
  selectedCategoryId: string | null;
  onSelectCategory: (id: string | null) => void;
  onUpdateLimit: (categoryId: string, limit: number) => void;
  onAddCategory: (name: string, limit: number, color: string) => void;
  onDeleteCategory: (categoryId: string) => void;
}

const SPRING = {
  type: "spring" as const,
  stiffness: 260,
  damping: 30,
};

export function CategoryBudgetsCard({
  breakdowns,
  selectedCategoryId,
  onSelectCategory,
  onUpdateLimit,
  onAddCategory,
  onDeleteCategory,
}: CategoryBudgetsCardProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [limitDraft, setLimitDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [newLimit, setNewLimit] = useState("200");
  const [newColor, setNewColor] = useState(CATEGORY_COLOR_SWATCHES[0]);

  function startEdit(id: string, current: number) {
    setEditingId(id);
    setLimitDraft(String(current));
  }

  function commitEdit(id: string) {
    const parsed = Number.parseFloat(limitDraft);
    if (Number.isFinite(parsed) && parsed >= 0) {
      onUpdateLimit(id, Math.round(parsed));
    }
    setEditingId(null);
  }

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    onAddCategory(newName.trim(), Number.parseFloat(newLimit) || 0, newColor);
    setNewName("");
    setNewLimit("200");
    setAdding(false);
  }

  const totalCap = breakdowns.reduce((sum, b) => sum + b.limit, 0);
  const totalSpent = breakdowns.reduce((sum, b) => sum + b.spent, 0);

  return (
    <section
      className="rounded-2xl border border-white/[0.08] p-5"
      style={{ backgroundColor: "var(--bg-card)" }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[14px] font-semibold tracking-tight text-[#ececea]">
            Category Budgets
          </h2>
          <p className="text-[11px] text-ink-muted">
            {formatCurrency(totalSpent, true)} of {formatCurrency(totalCap)}{" "}
            allocated · Click any cap to edit
          </p>
        </div>

        <Button
          variant="outline"
          size="xs"
          onClick={() => setAdding((v) => !v)}
          className="gap-1 border-white/[0.1] bg-white/[0.04] text-[#ececea] hover:bg-white/[0.09]"
        >
          {adding ? <X className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
          {adding ? "Cancel" : "Add"}
        </Button>
      </div>

      {/* Inline Add Category form */}
      <AnimatePresence initial={false}>
        {adding && (
          <motion.form
            onSubmit={handleAdd}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div
              className="mt-4 space-y-2.5 rounded-xl border border-white/[0.09] p-3"
              style={{ backgroundColor: "var(--bg-sidebar)" }}
            >
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Category name"
                  aria-label="Category name"
                  className="rounded-lg border border-white/[0.09] bg-white/[0.03] px-2.5 py-1.5 text-[12px] text-[#ececea] placeholder:text-ink-muted focus:border-white/[0.2] focus:outline-none sm:col-span-2"
                />
                <input
                  type="number"
                  min={0}
                  inputMode="decimal"
                  step="any"
                  value={newLimit}
                  onChange={(e) => setNewLimit(e.target.value)}
                  placeholder="Cap $"
                  aria-label="Monthly cap in dollars"
                  className="rounded-lg border border-white/[0.09] bg-white/[0.03] px-2.5 py-1.5 font-mono text-[12px] text-[#ececea] focus:border-white/[0.2] focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {CATEGORY_COLOR_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setNewColor(hex)}
                      aria-label={`Select color ${hex}`}
                      aria-pressed={newColor === hex}
                      className={`h-5 w-5 rounded-full border transition-transform ${
                        newColor === hex
                          ? "scale-110 border-white"
                          : "border-transparent opacity-70 hover:opacity-100"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
                <Button
                  type="submit"
                  size="xs"
                  className="border-transparent text-[#141414]"
                  style={{ backgroundColor: "var(--ws-accent)" }}
                >
                  Save category
                </Button>
              </div>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Progress rows */}
      <div className="mt-4 space-y-3">
        {breakdowns.map((item) => {
          const { category, spent, limit, remaining, ratio, overBudget } = item;
          const clampedPct = Math.min(100, Math.round(ratio * 100));
          const isEditing = editingId === category.id;
          const isFiltered = selectedCategoryId === category.id;
          const barColor = overBudget
            ? "#f08080"
            : ratio > 0.82
              ? "#e0a958"
              : category.color;

          return (
            <div
              key={category.id}
              className={`group rounded-xl border p-3 transition-colors ${
                isFiltered
                  ? "border-white/[0.2] bg-white/[0.05]"
                  : "border-white/[0.06] bg-white/[0.02] hover:border-white/[0.11]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onSelectCategory(isFiltered ? null : category.id)
                  }
                  aria-pressed={isFiltered}
                  className="flex min-w-0 items-center gap-2 text-left"
                  title={
                    isFiltered
                      ? "Clear expense filter"
                      : `Filter expenses by ${category.name}`
                  }
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: category.color }}
                  />
                  <span className="truncate text-[13px] font-medium text-[#ececea]">
                    {category.name}
                  </span>
                  {isFiltered && (
                    <span className="rounded-full bg-white/[0.08] px-1.5 py-0.5 text-[10px] text-[#a1a19e]">
                      Filtered
                    </span>
                  )}
                </button>

                <div className="flex shrink-0 items-center gap-1.5 font-mono text-[12px]">
                  <span className="text-[#ececea]">
                    {formatCurrency(spent, spent % 1 !== 0)}
                  </span>
                  <span className="text-ink-muted">/</span>

                  {isEditing ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        inputMode="decimal"
                        aria-label={`${category.name} monthly cap`}
                        min={0}
                        autoFocus
                        value={limitDraft}
                        onChange={(e) => setLimitDraft(e.target.value)}
                        onBlur={() => commitEdit(category.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") commitEdit(category.id);
                          if (e.key === "Escape") setEditingId(null);
                        }}
                        className="w-16 rounded border border-white/[0.2] bg-canvas px-1.5 py-0.5 text-right text-[12px] text-[#ececea] outline-none"
                      />
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          commitEdit(category.id);
                        }}
                        className="text-[var(--ws-accent)]"
                        aria-label="Save category limit"
                      >
                        <Check className="h-3 w-3" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => startEdit(category.id, limit)}
                      className="inline-flex items-center gap-1 rounded px-1 py-0.5 text-[#a1a19e] transition-colors hover:bg-white/[0.07] hover:text-[#ececea]"
                      aria-label={`${category.name} cap ${formatCurrency(limit)}, edit`}
                      title="Edit monthly budget cap"
                    >
                      <span>{formatCurrency(limit)}</span>
                      <Pencil className="h-2.5 w-2.5 reveal-on-hover transition-opacity" />
                    </button>
                  )}

                  {breakdowns.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteCategory(category.id)}
                      aria-label={`Delete ${category.name}`}
                      title="Remove category"
                      className="ml-0.5 rounded p-1.5 text-ink-muted reveal-on-hover transition-all hover:bg-red-500/15 hover:text-red-300"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                <motion.div
                  initial={false}
                  animate={{ width: `${clampedPct}%` }}
                  transition={SPRING}
                  className="h-full rounded-full"
                  style={{ backgroundColor: barColor }}
                />
              </div>

              <div className="mt-1.5 flex items-center justify-between text-[10px]">
                <span
                  style={{
                    color: overBudget ? "#f08080" : "var(--text-muted)",
                  }}
                >
                  {overBudget
                    ? `Over by ${formatCurrency(Math.abs(remaining), true)}`
                    : `${formatCurrency(remaining, true)} left`}
                </span>
                <span className="font-mono text-ink-muted">
                  {Math.round(ratio * 100)}%
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
