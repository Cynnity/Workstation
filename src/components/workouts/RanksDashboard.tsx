import { inkOf } from "@/lib/utils";
import { useState } from "react";
import { motion } from "motion/react";
import { Check, Pencil, RotateCcw, Trophy } from "lucide-react";
import { ALL_MUSCLES, MUSCLE_LABELS } from "@/lib/exercises";
import { fromLb } from "@/lib/ranks";
import type { MuscleGroupId, RankInfo, UnitSystem } from "@/types/workouts";
import { MuscleMap } from "./MuscleMap";

interface RanksDashboardProps {
  overallRank: RankInfo;
  muscleRanks: Record<MuscleGroupId, RankInfo>;
  unit: UnitSystem;
  bodyweightLb: number;
  totalWorkouts: number;
  totalPrs: number;
  onSetUnit: (unit: UnitSystem) => void;
  onSetBodyweight: (value: number, unit: UnitSystem) => void;
  onResetAll: () => void;
}

export function RanksDashboard({
  overallRank,
  muscleRanks,
  unit,
  bodyweightLb,
  totalWorkouts,
  totalPrs,
  onSetUnit,
  onSetBodyweight,
  onResetAll,
}: RanksDashboardProps) {
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroupId | null>(
    "chest",
  );
  const [editingBw, setEditingBw] = useState(false);
  const displayBw = Math.round(fromLb(bodyweightLb, unit));
  const [bwDraft, setBwDraft] = useState(String(displayBw));

  const muscleColors: Partial<Record<MuscleGroupId, string>> = {};
  for (const m of ALL_MUSCLES) {
    const r = muscleRanks[m];
    muscleColors[m] = r.tier === "unranked" ? "var(--muscle-idle)" : r.color;
  }

  function commitBw() {
    const parsed = Number.parseFloat(bwDraft);
    if (Number.isFinite(parsed) && parsed > 0) {
      onSetBodyweight(parsed, unit);
    } else {
      setBwDraft(String(displayBw));
    }
    setEditingBw(false);
  }

  return (
    <div className="space-y-4">
      {/* Liftoff-style Overall Rank Hero */}
      <section
        className="relative overflow-hidden rounded-2xl border border-line/[0.09] p-5 sm:p-6"
        style={{ backgroundColor: "var(--bg-card)" }}
      >
        <div
          className="pointer-events-none absolute -top-20 -left-20 h-52 w-52 rounded-full blur-3xl"
          style={{ backgroundColor: overallRank.glow }}
        />

        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <div
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-line/[0.14]"
              style={{
                backgroundColor: overallRank.glow,
                boxShadow: `0 0 28px ${overallRank.glow}`,
              }}
            >
              <Trophy
                className="h-8 w-8"
                style={{ color: inkOf(overallRank.color) }}
              />
            </div>

            <div>
              <div className="text-[10px] font-medium tracking-wider text-ink-soft uppercase">
                Overall Lifter Rank
              </div>
              <div
                className="text-3xl font-bold tracking-tight"
                style={{ color: inkOf(overallRank.color) }}
              >
                {overallRank.label}
              </div>
              <div className="mt-1 flex items-center gap-2 text-[11px] text-ink-soft">
                <span>{totalWorkouts} sessions logged</span>
                <span>·</span>
                <span>{totalPrs} PRs recorded</span>
              </div>
            </div>
          </div>

          {/* Bodyweight & Units personalization */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              className="flex items-center gap-2 rounded-xl border border-line/[0.09] px-3 py-2"
              style={{ backgroundColor: "var(--bg-sidebar)" }}
            >
              <span className="text-[10px] font-medium tracking-wider text-ink-muted uppercase">
                Bodyweight
              </span>
              {editingBw ? (
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    inputMode="decimal"
                    aria-label={`Bodyweight in ${unit}`}
                    min={unit === "kg" ? 23 : 50}
                    autoFocus
                    value={bwDraft}
                    onChange={(e) => setBwDraft(e.target.value)}
                    onBlur={commitBw}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") commitBw();
                      if (e.key === "Escape") setEditingBw(false);
                    }}
                    className="w-14 bg-transparent font-mono text-sm font-semibold text-ink outline-none"
                  />
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      commitBw();
                    }}
                    aria-label="Save bodyweight"
                    className="text-[var(--ws-accent)]"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setBwDraft(String(displayBw));
                    setEditingBw(true);
                  }}
                  className="inline-flex items-center gap-1 font-mono text-sm font-semibold text-ink hover:text-[var(--ws-accent)]"
                >
                  {displayBw} {unit}
                  <Pencil className="h-2.5 w-2.5 text-ink-muted" />
                </button>
              )}
            </div>

            <div
              className="inline-flex rounded-xl border border-line/[0.09] p-1"
              style={{ backgroundColor: "var(--bg-sidebar)" }}
            >
              {(["lb", "kg"] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => onSetUnit(u)}
                  aria-pressed={unit === u}
                  className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-medium uppercase transition-colors ${
                    unit === u
                      ? "bg-line/[0.1] text-ink"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onResetAll}
              title="Reset ranks & history to start fresh"
              className="flex h-9 items-center gap-1.5 rounded-xl border border-line/[0.08] px-2.5 text-[11px] text-ink-muted hover:bg-red-500/10 hover:text-danger"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          </div>
        </div>

        {/* Tier legend bar */}
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line/[0.07] pt-3.5 text-[10px] text-ink-soft">
          {[
            ["Bronze", "#b67c52"],
            ["Silver", "#a8b3be"],
            ["Gold", "#d9a94b"],
            ["Platinum", "#6ec7c9"],
            ["Emerald", "#5ec98f"],
            ["Diamond", "#8ba6f7"],
            ["Champion", "#d4735a"],
          ].map(([label, hex]) => (
            <span key={label} className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: hex }}
              />
              {label}
            </span>
          ))}
        </div>
      </section>

      {/* Dual Muscle Rank Heatmap + 17-Muscle Rank Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <div
            className="rounded-2xl border border-line/[0.08] p-4"
            style={{ backgroundColor: "var(--bg-card)" }}
          >
            <h3 className="text-[13px] font-semibold text-ink">
              Muscle Rank Map
            </h3>
            <p className="mb-2 text-[11px] text-ink-muted">
              Scaled to your {displayBw} {unit} bodyweight using Epley 1RM.
            </p>
            <MuscleMap
              muscleColors={muscleColors}
              muscleRanks={muscleRanks}
              selectedMuscle={selectedMuscle}
              onSelectMuscle={setSelectedMuscle}
              showLegend={false}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:col-span-7">
          {ALL_MUSCLES.map((m) => {
            const rank = muscleRanks[m];
            const active = selectedMuscle === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => setSelectedMuscle(m)}
                aria-pressed={active}
                className={`rounded-xl border p-3 text-left transition-colors ${
                  active
                    ? "border-line/[0.22] bg-line/[0.06]"
                    : "border-line/[0.07] bg-line/[0.02] hover:border-line/[0.14]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[12px] font-medium text-ink">
                    {MUSCLE_LABELS[m]}
                  </span>
                  <span
                    className="shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold"
                    style={{
                      backgroundColor: rank.glow,
                      color: inkOf(rank.color),
                    }}
                  >
                    {rank.label}
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-line/[0.07]">
                  <motion.div
                    initial={false}
                    animate={{ width: `${Math.round(rank.nextProgress * 100)}%` }}
                    transition={{ type: "spring", stiffness: 260, damping: 30 }}
                    className="h-full rounded-full"
                    style={{ backgroundColor: rank.color }}
                  />
                </div>
                <div className="mt-1 flex items-center justify-between text-[10px] text-ink-muted">
                  <span>
                    {rank.nextLabel
                      ? `Next: ${rank.nextLabel}`
                      : "Peak Tier Reached"}
                  </span>
                  <span className="font-mono">
                    {Math.round(rank.nextProgress * 100)}%
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
