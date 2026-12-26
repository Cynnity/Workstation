import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Plus, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ALL_MUSCLES, MUSCLE_LABELS } from "@/lib/exercises";
import { fromLb, getExerciseRank } from "@/lib/ranks";
import { strengthHistory } from "@/lib/workoutStats";
import type {
  CompletedWorkout,
  EquipmentType,
  ExerciseDef,
  MuscleGroupId,
  UnitSystem,
} from "@/types/workouts";
import { MuscleMap } from "./MuscleMap";
import { StrengthChart } from "./StrengthChart";

interface ExerciseLibraryProps {
  exercises: ExerciseDef[];
  history: CompletedWorkout[];
  best1RmLb: Record<string, number>;
  bodyweightLb: number;
  unit: UnitSystem;
  hasActiveSession: boolean;
  onAddToActiveSession: (exerciseId: string) => void;
  onCreateCustomExercise: (input: {
    name: string;
    equipment: EquipmentType;
    primaryMuscles: MuscleGroupId[];
    secondaryMuscles: MuscleGroupId[];
    isBodyweight?: boolean;
  }) => void;
}

const EQUIPMENTS: ("All" | EquipmentType)[] = [
  "All",
  "Barbell",
  "Dumbbell",
  "Cable",
  "Machine",
  "Smith",
  "Bodyweight",
];

export function ExerciseLibrary({
  exercises,
  history,
  best1RmLb,
  bodyweightLb,
  unit,
  hasActiveSession,
  onAddToActiveSession,
  onCreateCustomExercise,
}: ExerciseLibraryProps) {
  const [query, setQuery] = useState("");
  const [equipment, setEquipment] = useState<"All" | EquipmentType>("All");
  const [muscleFilter, setMuscleFilter] = useState<MuscleGroupId | null>(null);
  const [selectedId, setSelectedId] = useState<string>(
    exercises[0]?.id ?? "",
  );
  const [adding, setAdding] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customEquip, setCustomEquip] = useState<EquipmentType>("Machine");
  const [customPrimary, setCustomPrimary] = useState<MuscleGroupId>("chest");
  const [customSecondary, setCustomSecondary] =
    useState<MuscleGroupId>("triceps");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (equipment !== "All" && ex.equipment !== equipment) return false;
      if (
        muscleFilter &&
        !ex.primaryMuscles.includes(muscleFilter) &&
        !ex.secondaryMuscles.includes(muscleFilter)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q) ||
        ex.primaryMuscles.some((m) =>
          MUSCLE_LABELS[m].toLowerCase().includes(q),
        )
      );
    });
  }, [exercises, query, equipment, muscleFilter]);

  const selected =
    exercises.find((e) => e.id === selectedId) ?? filtered[0] ?? null;
  const selectedBestLb = selected ? best1RmLb[selected.id] ?? 0 : 0;
  const selectedRank = selected
    ? getExerciseRank(selected, selectedBestLb, bodyweightLb)
    : null;

  const strength = useMemo(
    () => (selected ? strengthHistory(history, selected, bodyweightLb) : []),
    [history, selected, bodyweightLb],
  );

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!customName.trim()) return;
    onCreateCustomExercise({
      name: customName.trim(),
      equipment: customEquip,
      primaryMuscles: [customPrimary],
      secondaryMuscles:
        customSecondary !== customPrimary ? [customSecondary] : [],
      isBodyweight: customEquip === "Bodyweight",
    });
    setCustomName("");
    setAdding(false);
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left: Search, Filters & Exercise List */}
      <div className="space-y-3 lg:col-span-7">
        <div
          className="space-y-3 rounded-2xl border border-white/[0.08] p-4"
          style={{ backgroundColor: "var(--bg-card)" }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search ${exercises.length} commercial gym exercises…`}
                aria-label="Search exercises"
                className="w-full rounded-lg border border-white/[0.09] bg-canvas py-1.5 pr-3 pl-8 text-[12px] text-[#ececea] placeholder:text-ink-muted focus:border-white/[0.2] focus:outline-none"
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAdding((v) => !v)}
              className="gap-1 border-white/[0.1] bg-white/[0.04] text-[#ececea]"
            >
              {adding ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              {adding ? "Cancel" : "Custom"}
            </Button>
          </div>

          <AnimatePresence initial={false}>
            {adding && (
              <motion.form
                onSubmit={handleCreate}
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div
                  className="space-y-2 rounded-xl border border-white/[0.09] p-3"
                  style={{ backgroundColor: "var(--bg-sidebar)" }}
                >
                  <input
                    type="text"
                    required
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="Custom exercise name (e.g. Converging Chest Press)"
                    aria-label="Custom exercise name"
                    className="w-full rounded-lg border border-white/[0.09] bg-canvas px-2.5 py-1.5 text-[12px] text-[#ececea] placeholder:text-ink-muted focus:outline-none"
                  />
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <select
                      value={customEquip}
                      onChange={(e) =>
                        setCustomEquip(e.target.value as EquipmentType)
                      }
                      aria-label="Equipment"
                      className="rounded-lg border border-white/[0.09] bg-canvas px-2 py-1.5 text-[11px] text-[#ececea]"
                    >
                      {EQUIPMENTS.filter((x) => x !== "All").map((eq) => (
                        <option key={eq} value={eq}>
                          {eq}
                        </option>
                      ))}
                    </select>
                    <select
                      value={customPrimary}
                      onChange={(e) =>
                        setCustomPrimary(e.target.value as MuscleGroupId)
                      }
                      aria-label="Primary muscle"
                      className="rounded-lg border border-white/[0.09] bg-canvas px-2 py-1.5 text-[11px] text-[#ececea]"
                    >
                      {ALL_MUSCLES.map((m) => (
                        <option key={m} value={m}>
                          Primary: {MUSCLE_LABELS[m]}
                        </option>
                      ))}
                    </select>
                    <select
                      value={customSecondary}
                      onChange={(e) =>
                        setCustomSecondary(e.target.value as MuscleGroupId)
                      }
                      aria-label="Secondary muscle"
                      className="rounded-lg border border-white/[0.09] bg-canvas px-2 py-1.5 text-[11px] text-[#ececea]"
                    >
                      {ALL_MUSCLES.map((m) => (
                        <option key={m} value={m}>
                          Secondary: {MUSCLE_LABELS[m]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex justify-end">
                    <Button
                      type="submit"
                      size="xs"
                      className="border-transparent text-[#141414]"
                      style={{ backgroundColor: "var(--ws-accent)" }}
                    >
                      Save exercise
                    </Button>
                  </div>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          {/* Equipment filter chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            {EQUIPMENTS.map((eq) => {
              const active = equipment === eq;
              return (
                <button
                  key={eq}
                  type="button"
                  onClick={() => setEquipment(eq)}
                  aria-pressed={active}
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                    active
                      ? "border-transparent text-[#141414]"
                      : "border-white/[0.08] bg-white/[0.03] text-[#a1a19e] hover:text-[#ececea]"
                  }`}
                  style={
                    active
                      ? { backgroundColor: "var(--ws-accent)" }
                      : undefined
                  }
                >
                  {eq}
                </button>
              );
            })}
            {/* Same filter as tapping the muscle map, but reachable by keyboard */}
            <select
              value={muscleFilter ?? ""}
              onChange={(e) =>
                setMuscleFilter((e.target.value as MuscleGroupId) || null)
              }
              aria-label="Filter by muscle"
              className="rounded-full border border-white/[0.08] bg-card px-2 py-0.5 text-[11px] font-medium text-[#a1a19e]"
            >
              <option value="">Any muscle</option>
              {ALL_MUSCLES.map((m) => (
                <option key={m} value={m}>
                  {MUSCLE_LABELS[m]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Scrollable Exercise List */}
        <div className="max-h-[min(520px,60dvh)] space-y-1.5 overflow-y-auto pr-1">
          {filtered.length === 0 && (
            <p className="rounded-xl border border-dashed border-white/[0.1] py-10 text-center text-[12px] text-ink-muted">
              No exercises match these filters.
            </p>
          )}
          {filtered.map((ex) => {
            const best = best1RmLb[ex.id] ?? 0;
            const rank = getExerciseRank(ex, best, bodyweightLb);
            const active = selected?.id === ex.id;

            return (
              <button
                key={ex.id}
                type="button"
                onClick={() => setSelectedId(ex.id)}
                aria-pressed={active}
                className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                  active
                    ? "border-white/[0.22] bg-white/[0.07]"
                    : "border-white/[0.07] bg-white/[0.02] hover:border-white/[0.14]"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-[13px] font-medium text-[#ececea]">
                      {ex.name}
                    </span>
                    {ex.isCustom && (
                      <span className="rounded bg-white/[0.08] px-1.5 py-0.2 text-[9px] text-[#a1a19e]">
                        Custom
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 truncate text-[10px] text-ink-muted">
                    {ex.equipment} ·{" "}
                    {ex.primaryMuscles.map((m) => MUSCLE_LABELS[m]).join(", ")}
                  </div>
                </div>

                <span
                  className="shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-medium"
                  style={{
                    backgroundColor: rank.glow,
                    color: rank.color,
                  }}
                >
                  {rank.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: Live Muscle Map Preview + Details */}
      <aside className="lg:col-span-5">
        <div
          className="lg:sticky lg:top-4 space-y-3 rounded-2xl border border-white/[0.08] p-4"
          style={{ backgroundColor: "var(--bg-card)" }}
        >
          {selected && selectedRank ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-[15px] font-semibold tracking-tight text-[#ececea]">
                    {selected.name}
                  </h3>
                  <p className="text-[11px] text-[#a1a19e]">
                    {selected.equipment}
                    {selectedBestLb > 0
                      ? ` · Est. 1RM ${Math.round(fromLb(selectedBestLb, unit))} ${unit}`
                      : " · Not logged yet"}
                  </p>
                </div>
                <span
                  className="shrink-0 rounded-full px-2.5 py-1 font-mono text-[11px] font-semibold"
                  style={{
                    backgroundColor: selectedRank.glow,
                    color: selectedRank.color,
                  }}
                >
                  {selectedRank.label}
                </span>
              </div>

              <MuscleMap
                primaryMuscles={selected.primaryMuscles}
                secondaryMuscles={selected.secondaryMuscles}
                selectedMuscle={muscleFilter}
                onSelectMuscle={(m) =>
                  setMuscleFilter((prev) => (prev === m ? null : m))
                }
              />

              {strength.length > 1 ? (
                <StrengthChart
                  key={selected.id}
                  points={strength}
                  unit={unit}
                />
              ) : (
                <p className="text-[11px] text-ink-muted">
                  {strength.length === 1
                    ? "Logged once. A strength chart appears after the next workout with this lift."
                    : "Log this lift in two workouts to see a strength chart."}
                </p>
              )}

              {selected.cue && (
                <p className="rounded-lg border border-white/[0.07] bg-white/[0.025] px-3 py-2 text-[11px] leading-relaxed text-[#a1a19e]">
                  {selected.cue}
                </p>
              )}

              {hasActiveSession && (
                <Button
                  size="sm"
                  onClick={() => onAddToActiveSession(selected.id)}
                  className="w-full gap-1.5 border-transparent text-[#141414]"
                  style={{ backgroundColor: "var(--ws-accent)" }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add to Active Workout
                </Button>
              )}
            </>
          ) : (
            <p className="py-12 text-center text-[12px] text-ink-muted">
              Select an exercise to inspect its muscle map.
            </p>
          )}
        </div>
      </aside>
    </div>
  );
}
