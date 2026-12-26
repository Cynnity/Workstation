import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  BookmarkPlus,
  Check,
  Clock,
  Disc3,
  Dumbbell,
  Flame,
  Minus,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  Square,
  Timer,
  Trash2,
  Trophy,
  X,
} from "lucide-react";
import { useConfirm } from "@/components/ConfirmDialog";
import { NumberInput } from "@/components/NumberInput";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MUSCLE_LABELS } from "@/lib/exercises";
import { formatDurationClock } from "@/hooks/useWorkoutTracker";
import { getExerciseRank } from "@/lib/ranks";
import { lastSetsOf } from "@/lib/workoutStats";
import type {
  ActiveWorkoutSession,
  CompletedWorkout,
  ExerciseDef,
  MuscleGroupId,
  UnitSystem,
  WorkoutSet,
  WorkoutTemplate,
} from "@/types/workouts";
import { MuscleMap } from "./MuscleMap";
import { PlateCalculatorDialog } from "./PlateCalculatorDialog";

interface ActiveWorkoutPanelProps {
  session: ActiveWorkoutSession | null;
  templates: WorkoutTemplate[];
  history: CompletedWorkout[];
  allExercises: ExerciseDef[];
  exerciseMap: Map<string, ExerciseDef>;
  best1RmLb: Record<string, number>;
  bodyweightLb: number;
  unit: UnitSystem;
  elapsedSeconds: number;
  isTimerRunning: boolean;
  restSecondsLeft: number;
  onSetRestSeconds: (s: number) => void;
  onStartTemplate: (template: WorkoutTemplate) => void;
  onStartEmpty: () => void;
  onRenameSession: (name: string) => void;
  onToggleTimer: () => void;
  onAdjustTimer: (delta: number) => void;
  onSetTimerSeconds: (seconds: number) => void;
  onAddExercise: (exerciseId: string) => void;
  onRemoveExercise: (instanceId: string) => void;
  onAddSet: (instanceId: string) => void;
  onRemoveSet: (instanceId: string, setId: string) => void;
  onUpdateSet: (
    instanceId: string,
    setId: string,
    patch: Partial<Pick<WorkoutSet, "weight" | "reps">>,
  ) => void;
  onToggleSetComplete: (instanceId: string, setId: string) => void;
  onFinishWorkout: () => CompletedWorkout | null;
  onDiscardWorkout: () => void;
  onSaveAsTemplate: () => WorkoutTemplate | null;
  onDeleteTemplate: (id: string) => void;
}

export function ActiveWorkoutPanel({
  session,
  templates,
  history,
  allExercises,
  exerciseMap,
  best1RmLb,
  bodyweightLb,
  unit,
  elapsedSeconds,
  isTimerRunning,
  restSecondsLeft,
  onSetRestSeconds,
  onStartTemplate,
  onStartEmpty,
  onRenameSession,
  onToggleTimer,
  onAdjustTimer,
  onSetTimerSeconds,
  onAddExercise,
  onRemoveExercise,
  onAddSet,
  onRemoveSet,
  onUpdateSet,
  onToggleSetComplete,
  onFinishWorkout,
  onDiscardWorkout,
  onSaveAsTemplate,
  onDeleteTemplate,
}: ActiveWorkoutPanelProps) {
  const [editingTime, setEditingTime] = useState(false);
  const [timeDraft, setTimeDraft] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState("");
  const [summary, setSummary] = useState<CompletedWorkout | null>(null);
  const [plateTarget, setPlateTarget] = useState<{
    instanceId: string;
    setId: string;
    weight: number;
  } | null>(null);
  const [savedTpl, setSavedTpl] = useState(false);
  const confirm = useConfirm();

  const { primaryMuscles, secondaryMuscles } = useMemo(() => {
    const primary = new Set<MuscleGroupId>();
    const secondary = new Set<MuscleGroupId>();
    for (const wx of session?.exercises ?? []) {
      const def = exerciseMap.get(wx.exerciseId);
      if (!def) continue;
      def.primaryMuscles.forEach((m) => primary.add(m));
      def.secondaryMuscles.forEach((m) => {
        if (!primary.has(m)) secondary.add(m);
      });
    }
    return {
      primaryMuscles: Array.from(primary),
      secondaryMuscles: Array.from(secondary),
    };
  }, [session, exerciseMap]);

  const pickerResults = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    if (!q) return allExercises;
    return allExercises.filter(
      (ex) =>
        ex.name.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q) ||
        ex.primaryMuscles.some((m) =>
          MUSCLE_LABELS[m].toLowerCase().includes(q),
        ),
    );
  }, [allExercises, pickerQuery]);

  function openTimeEditor() {
    setTimeDraft(String(Math.floor(elapsedSeconds / 60)));
    setEditingTime(true);
  }

  function commitTimeEditor() {
    const mins = Number.parseFloat(timeDraft);
    if (Number.isFinite(mins) && mins >= 0) {
      onSetTimerSeconds(Math.round(mins * 60));
    }
    setEditingTime(false);
  }

  async function handleFinish() {
    const anyDone = session?.exercises.some((ex) =>
      ex.sets.some((set) => set.completed),
    );
    if (!anyDone) {
      const ok = await confirm({
        title: "Finish without any sets?",
        description:
          "No sets are ticked as done, so this workout would be saved empty.",
        confirmLabel: "Finish anyway",
      });
      if (!ok) return;
    }
    const result = onFinishWorkout();
    if (result) setSummary(result);
  }

  async function handleDiscard() {
    const ok = await confirm({
      title: "Discard this workout?",
      description: "The timer and every set you logged will be lost.",
      confirmLabel: "Discard",
    });
    if (ok) onDiscardWorkout();
  }

  // ============ NO ACTIVE SESSION → SHOW PRE-MADE TEMPLATES ============
  if (!session) {
    return (
      <div className="space-y-4">
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] p-5"
          style={{ backgroundColor: "var(--bg-card)" }}
        >
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight text-[#ececea]">
              Start a Workout
            </h2>
            <p className="mt-0.5 text-[12px] text-[#a1a19e]">
              Pick a pre-made commercial gym split or start a blank live session
              with timer &amp; PR tracking.
            </p>
          </div>
          <Button
            onClick={onStartEmpty}
            className="gap-1.5 border-transparent text-[#141414] hover:opacity-90"
            style={{ backgroundColor: "var(--ws-accent)" }}
          >
            <Plus className="h-4 w-4" />
            Start Empty Workout
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {templates.map((tpl) => {
            const prim = new Set<MuscleGroupId>();
            const sec = new Set<MuscleGroupId>();
            for (const id of tpl.exerciseIds) {
              const ex = exerciseMap.get(id);
              if (!ex) continue;
              ex.primaryMuscles.forEach((m) => prim.add(m));
              ex.secondaryMuscles.forEach((m) => {
                if (!prim.has(m)) sec.add(m);
              });
            }

            return (
              <motion.article
                key={tpl.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-col justify-between rounded-2xl border border-white/[0.08] p-4 transition-colors hover:border-white/[0.16]"
                style={{ backgroundColor: "var(--bg-card)" }}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span
                        className="inline-block rounded-full px-2 py-0.5 text-[10px] font-medium"
                        style={{
                          backgroundColor: "var(--ws-accent-soft)",
                          color: "var(--ws-accent)",
                        }}
                      >
                        {tpl.splitTag}
                      </span>
                      <h3 className="mt-1.5 text-[15px] font-semibold tracking-tight text-[#ececea]">
                        {tpl.name}
                      </h3>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <span className="font-mono text-[10px] text-ink-muted">
                        {tpl.exerciseIds.length} lifts
                      </span>
                      {tpl.isCustom && (
                        <button
                          type="button"
                          onClick={() => onDeleteTemplate(tpl.id)}
                          aria-label={`Delete template ${tpl.name}`}
                          title="Delete template"
                          className="rounded p-1.5 text-ink-muted hover:bg-red-500/15 hover:text-red-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="mt-1 text-[12px] text-[#a1a19e]">
                    {tpl.description}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-1">
                    {Array.from(prim)
                      .slice(0, 4)
                      .map((m) => (
                        <span
                          key={m}
                          className="rounded-md border border-white/[0.07] bg-white/[0.03] px-1.5 py-0.5 text-[10px] text-[#a1a19e]"
                        >
                          {MUSCLE_LABELS[m]}
                        </span>
                      ))}
                  </div>
                </div>

                <Button
                  size="sm"
                  onClick={() => onStartTemplate(tpl)}
                  className="mt-4 w-full gap-1.5 border border-white/[0.1] bg-white/[0.05] text-[#ececea] hover:border-transparent hover:bg-[var(--ws-accent)] hover:text-[#141414]"
                >
                  <Play className="h-3.5 w-3.5" />
                  Start {tpl.name}
                </Button>
              </motion.article>
            );
          })}
        </div>

        {/* Finish summary dialog */}
        <Dialog open={!!summary} onOpenChange={(o) => !o && setSummary(null)}>
          <DialogContent className="border-white/[0.1] bg-sidebar text-[#ececea] sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-lg">
                <Trophy
                  className="h-5 w-5"
                  style={{ color: "var(--ws-accent)" }}
                />
                Workout Saved!
              </DialogTitle>
              <DialogDescription className="text-[#a1a19e]">
                {summary?.name} logged to history &amp; muscle ranks updated.
              </DialogDescription>
            </DialogHeader>
            {summary && (
              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <div className="rounded-xl border border-white/[0.08] bg-card p-3">
                  <div className="text-[10px] text-ink-muted uppercase">
                    Duration
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-semibold">
                    {formatDurationClock(summary.durationSeconds)}
                  </div>
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-card p-3">
                  <div className="text-[10px] text-ink-muted uppercase">
                    Volume
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-semibold">
                    {summary.totalVolume.toLocaleString()} {summary.unit}
                  </div>
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-card p-3">
                  <div className="text-[10px] text-ink-muted uppercase">
                    Sets Done
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-semibold">
                    {summary.setsCompleted}
                  </div>
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-card p-3">
                  <div className="text-[10px] text-ink-muted uppercase">
                    New PRs
                  </div>
                  <div
                    className="mt-0.5 font-mono text-lg font-semibold"
                    style={{ color: "var(--ws-accent)" }}
                  >
                    {summary.prCount}
                  </div>
                </div>
              </div>
            )}
            <Button
              onClick={() => setSummary(null)}
              className="mt-2 w-full border-transparent text-[#141414]"
              style={{ backgroundColor: "var(--ws-accent)" }}
            >
              Done
            </Button>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // ============ ACTIVE WORKOUT SESSION ============
  const completedSets = session.exercises.reduce(
    (s, ex) => s + ex.sets.filter((st) => st.completed).length,
    0,
  );
  const totalSets = session.exercises.reduce((s, ex) => s + ex.sets.length, 0);
  const liveVolume = session.exercises.reduce(
    (s, ex) =>
      s +
      ex.sets
        .filter((st) => st.completed)
        .reduce((acc, st) => acc + st.weight * st.reps, 0),
    0,
  );

  return (
    <div className="space-y-4">
      {/* Live Timer & Session Control Bar */}
      <section
        className="rounded-2xl border border-white/[0.12] p-4 sm:p-5"
        style={{ backgroundColor: "var(--bg-card)" }}
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2">
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium"
                style={{
                  backgroundColor: isTimerRunning
                    ? "var(--ws-accent-soft)"
                    : "rgba(255,255,255,0.08)",
                  color: isTimerRunning ? "var(--ws-accent)" : "#a1a19e",
                }}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isTimerRunning ? "animate-pulse" : ""
                  }`}
                  style={{
                    backgroundColor: isTimerRunning
                      ? "var(--ws-accent)"
                      : "#a1a19e",
                  }}
                />
                {isTimerRunning ? "Live" : "Paused"}
              </span>
              <span className="font-mono text-[11px] text-ink-muted">
                {completedSets}/{totalSets} sets ·{" "}
                {Math.round(liveVolume).toLocaleString()} {unit}
              </span>
            </div>
            <input
              type="text"
              value={session.name}
              onChange={(e) => onRenameSession(e.target.value)}
              aria-label="Workout name"
              className="w-full bg-transparent text-xl font-semibold tracking-tight text-[#ececea] focus:outline-none"
            />
          </div>

          {/* Editable / Pausable / Endable Timer Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex items-center gap-1 rounded-xl border border-white/[0.1] px-2.5 py-1.5"
              style={{ backgroundColor: "var(--bg-sidebar)" }}
            >
              <Clock
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: "var(--ws-accent)" }}
              />
              {editingTime ? (
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    inputMode="numeric"
                    aria-label="Workout minutes"
                    min={0}
                    step="1"
                    autoFocus
                    value={timeDraft}
                    onChange={(e) => setTimeDraft(e.target.value)}
                    onBlur={commitTimeEditor}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") commitTimeEditor();
                      if (e.key === "Escape") setEditingTime(false);
                    }}
                    className="w-12 bg-transparent font-mono text-base font-semibold text-[#ececea] outline-none"
                  />
                  <span className="text-[10px] text-ink-muted">min</span>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      commitTimeEditor();
                    }}
                    aria-label="Save timer minutes"
                    className="text-[var(--ws-accent)]"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={openTimeEditor}
                  title="Click to edit workout duration (minutes)"
                  className="group inline-flex items-center gap-1.5 font-mono text-lg font-semibold text-[#ececea] hover:text-[var(--ws-accent)]"
                >
                  <span>{formatDurationClock(elapsedSeconds)}</span>
                  <Pencil className="h-3 w-3 reveal-on-hover transition-opacity" />
                </button>
              )}

              <div className="ml-1 flex items-center gap-0.5 border-l border-white/[0.1] pl-1.5">
                <button
                  type="button"
                  onClick={() => onAdjustTimer(-60)}
                  title="Subtract 1 minute"
                  aria-label="Subtract 1 minute"
                  className="flex h-6 w-6 items-center justify-center rounded text-[#a1a19e] hover:bg-white/[0.08] hover:text-[#ececea]"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onAdjustTimer(60)}
                  title="Add 1 minute"
                  aria-label="Add 1 minute"
                  className="flex h-6 w-6 items-center justify-center rounded text-[#a1a19e] hover:bg-white/[0.08] hover:text-[#ececea]"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={onToggleTimer}
              className="gap-1.5 border-white/[0.12] bg-white/[0.05] text-[#ececea]"
            >
              {isTimerRunning ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  Resume
                </>
              )}
            </Button>

            <Button
              size="sm"
              onClick={() => void handleFinish()}
              className="gap-1.5 border-transparent text-[#141414] hover:opacity-90"
              style={{ backgroundColor: "var(--ws-accent)" }}
            >
              <Square className="h-3 w-3 fill-current" />
              Finish
            </Button>

            <button
              type="button"
              onClick={() => {
                if (onSaveAsTemplate()) {
                  setSavedTpl(true);
                  window.setTimeout(() => setSavedTpl(false), 1800);
                }
              }}
              title="Save exercises as a reusable template"
              aria-label="Save as template"
              className="flex h-8 items-center gap-1 rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 text-[11px] font-medium text-[#a1a19e] hover:text-[#ececea]"
            >
              {savedTpl ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Saved
                </>
              ) : (
                <>
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Save</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => void handleDiscard()}
              title="Discard active workout"
              aria-label="Discard workout"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] text-ink-muted hover:bg-red-500/15 hover:text-red-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Rest timer pill */}
        <AnimatePresence>
          {restSecondsLeft > 0 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div
                className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] px-3 py-2 text-[12px]"
                style={{ backgroundColor: "var(--bg-sidebar)" }}
              >
                <div className="flex items-center gap-2">
                  <Timer
                    className="h-3.5 w-3.5"
                    style={{ color: "var(--ws-accent)" }}
                  />
                  <span className="text-[#a1a19e]">Rest timer</span>
                  <span
                    className="font-mono font-semibold"
                    style={{ color: "var(--ws-accent)" }}
                  >
                    {formatDurationClock(restSecondsLeft)}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  {[60, 90, 120].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => onSetRestSeconds(sec)}
                      className="rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-[#a1a19e] hover:text-[#ececea]"
                    >
                      {sec}s
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => onSetRestSeconds(0)}
                    className="ml-1 rounded p-1 text-ink-muted hover:text-[#ececea]"
                    aria-label="Dismiss rest timer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Main Layout: Exercises (left) + Live Muscle Heatmap (right) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-3.5 lg:col-span-8">
          {session.exercises.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.12] px-6 py-12 text-center">
              <Dumbbell className="mb-2 h-6 w-6 text-ink-muted" />
              <p className="text-[13px] font-medium text-[#ececea]">
                No exercises added yet
              </p>
              <p className="mt-1 text-[12px] text-ink-muted">
                Tap &ldquo;Add Exercise&rdquo; to pick from 45+ commercial gym
                lifts or your custom entries.
              </p>
            </div>
          ) : (
            session.exercises.map((wx) => {
              const def = exerciseMap.get(wx.exerciseId);
              if (!def) return null;
              const best = best1RmLb[def.id] ?? 0;
              const rank = getExerciseRank(def, best, bodyweightLb);
              const lastSets = lastSetsOf(history, def.id, unit);

              return (
                <article
                  key={wx.id}
                  className="overflow-hidden rounded-2xl border border-white/[0.08]"
                  style={{ backgroundColor: "var(--bg-card)" }}
                >
                  {/* Exercise Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-[14px] font-semibold text-[#ececea]">
                          {def.name}
                        </h3>
                        <span className="rounded-md border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 text-[10px] text-[#a1a19e]">
                          {def.equipment}
                        </span>
                        <span
                          className="rounded-full px-2 py-0.5 font-mono text-[10px] font-medium"
                          style={{
                            backgroundColor: rank.glow,
                            color: rank.color,
                          }}
                        >
                          {rank.label}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[10px] text-ink-muted">
                        {def.primaryMuscles
                          .map((m) => MUSCLE_LABELS[m])
                          .join(", ")}
                        {def.secondaryMuscles.length > 0
                          ? ` · ${def.secondaryMuscles
                              .map((m) => MUSCLE_LABELS[m])
                              .join(", ")}`
                          : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveExercise(wx.id)}
                      aria-label={`Remove ${def.name}`}
                      className="rounded-lg p-1.5 text-ink-muted hover:bg-red-500/15 hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Sets table */}
                  <div className="px-3 py-3 sm:px-4">
                    <div className="mb-2 grid grid-cols-[30px_minmax(0,1.3fr)_minmax(0,1fr)_40px_28px] gap-1.5 px-1 text-[10px] sm:gap-2 font-medium tracking-wider text-ink-muted uppercase">
                      <span>Set</span>
                      <span>{def.isBodyweight ? `+Wt (${unit})` : unit}</span>
                      <span>Reps</span>
                      <span className="text-center">Done</span>
                      <span aria-hidden="true" />
                    </div>

                    <div className="space-y-1.5">
                      {wx.sets.map((set, idx) => (
                        <div
                          key={set.id}
                          className={`grid grid-cols-[30px_minmax(0,1.3fr)_minmax(0,1fr)_40px_28px] items-center gap-1.5 rounded-lg px-1 py-1 transition-colors sm:gap-2 ${
                            set.completed ? "bg-emerald-500/[0.08]" : ""
                          }`}
                        >
                          <div className="flex items-center gap-1 font-mono text-[12px] text-[#a1a19e]">
                            <span>{idx + 1}</span>
                            {set.isPr && (
                              <Flame
                                className="h-3 w-3 text-[#d99b43]"
                                aria-label="New PR!"
                              />
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            <NumberInput
                              step="2.5"
                              value={set.weight}
                              onValueChange={(weight) =>
                                onUpdateSet(wx.id, set.id, { weight })
                              }
                              aria-label={`Set ${idx + 1} weight`}
                              className="w-full rounded-md border border-white/[0.09] bg-canvas px-2.5 py-1.5 font-mono text-[13px] text-[#ececea] focus:border-white/[0.25] focus:outline-none"
                            />
                            {def.equipment === "Barbell" && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPlateTarget({
                                    instanceId: wx.id,
                                    setId: set.id,
                                    weight: set.weight,
                                  })
                                }
                                title="Open barbell plate calculator"
                                aria-label="Plate calculator"
                                className="flex h-8 w-7 shrink-0 items-center justify-center rounded-md border border-white/[0.09] bg-white/[0.03] text-[#a1a19e] hover:bg-white/[0.09] hover:text-[var(--ws-accent)]"
                              >
                                <Disc3 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>

                          <NumberInput
                            integer
                            step="1"
                            value={set.reps}
                            onValueChange={(reps) =>
                              onUpdateSet(wx.id, set.id, { reps })
                            }
                            aria-label={`Set ${idx + 1} reps`}
                            className="w-full rounded-md border border-white/[0.09] bg-canvas px-2.5 py-1.5 font-mono text-[13px] text-[#ececea] focus:border-white/[0.25] focus:outline-none"
                          />

                          <div className="flex justify-center">
                            <button
                              type="button"
                              onClick={() => onToggleSetComplete(wx.id, set.id)}
                              aria-label={`Set ${idx + 1} done`}
                              aria-pressed={set.completed}
                              className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-all active:scale-90 ${
                                set.completed
                                  ? "border-transparent bg-emerald-500 text-[#141414]"
                                  : "border-white/[0.15] bg-white/[0.04] text-[#a1a19e] hover:border-white/[0.3]"
                              }`}
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => onRemoveSet(wx.id, set.id)}
                            aria-label={`Delete set ${idx + 1}`}
                            className="flex h-8 w-7 items-center justify-center rounded text-ink-muted hover:bg-red-500/15 hover:text-red-300"
                          >
                            <X className="h-3 w-3" />
                          </button>

                          {lastSets[idx] && (
                            <p className="col-span-4 col-start-2 -mt-0.5 text-[11px] text-ink-muted">
                              Last time {lastSets[idx].weight} {unit} ×{" "}
                              {lastSets[idx].reps}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => onAddSet(wx.id)}
                      className="mt-2.5 flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-white/[0.1] py-1.5 text-[11px] font-medium text-[#a1a19e] transition-colors hover:border-white/[0.2] hover:bg-white/[0.03] hover:text-[#ececea]"
                    >
                      <Plus className="h-3 w-3" />
                      Add Set
                    </button>
                  </div>
                </article>
              );
            })
          )}

          <Button
            variant="outline"
            onClick={() => setPickerOpen(true)}
            className="w-full gap-1.5 border-dashed border-white/[0.16] bg-white/[0.02] py-5 text-[#ececea] hover:bg-white/[0.06]"
          >
            <Plus className="h-4 w-4" />
            Add Exercise
          </Button>
        </div>

        {/* Live Session Muscle Map */}
        <aside className="lg:col-span-4">
          <div
            className="lg:sticky lg:top-4 rounded-2xl border border-white/[0.08] p-4"
            style={{ backgroundColor: "var(--bg-card)" }}
          >
            <h3 className="text-[13px] font-semibold text-[#ececea]">
              Session Muscle Map
            </h3>
            <p className="mb-2 text-[11px] text-ink-muted">
              Highlights every muscle targeted by this workout.
            </p>
            <MuscleMap
              primaryMuscles={primaryMuscles}
              secondaryMuscles={secondaryMuscles}
              showLegend={true}
            />
          </div>
        </aside>
      </div>

      {/* Add Exercise Picker Modal */}
      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className="border-white/[0.1] bg-sidebar text-[#ececea] sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Exercise</DialogTitle>
            <DialogDescription className="text-[#a1a19e]">
              Search {allExercises.length} commercial gym &amp; custom lifts.
            </DialogDescription>
          </DialogHeader>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              value={pickerQuery}
              onChange={(e) => setPickerQuery(e.target.value)}
              placeholder="Search exercise, muscle, or equipment…"
              aria-label="Search exercises"
              className="w-full rounded-lg border border-white/[0.1] bg-canvas py-2 pr-3 pl-9 text-[13px] text-[#ececea] placeholder:text-ink-muted focus:border-white/[0.25] focus:outline-none"
            />
          </div>
          <div className="max-h-[320px] space-y-1.5 overflow-y-auto pr-1">
            {pickerResults.length === 0 && (
              <p className="py-8 text-center text-[12px] text-ink-muted">
                No matching exercises. Add your own from Library → Custom.
              </p>
            )}
            {pickerResults.map((ex) => (
              <button
                key={ex.id}
                type="button"
                onClick={() => {
                  onAddExercise(ex.id);
                  setPickerOpen(false);
                  setPickerQuery("");
                }}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-card px-3 py-2.5 text-left transition-colors hover:border-white/[0.18] hover:bg-white/[0.06]"
              >
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-medium text-[#ececea]">
                    {ex.name}
                  </div>
                  <div className="truncate text-[10px] text-ink-muted">
                    {ex.equipment} ·{" "}
                    {ex.primaryMuscles.map((m) => MUSCLE_LABELS[m]).join(", ")}
                  </div>
                </div>
                <Plus className="h-4 w-4 shrink-0 text-[var(--ws-accent)]" />
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Barbell Plate Calculator Dialog */}
      <PlateCalculatorDialog
        open={Boolean(plateTarget)}
        onOpenChange={(o) => !o && setPlateTarget(null)}
        initialWeight={plateTarget?.weight ?? (unit === "kg" ? 20 : 45)}
        unit={unit}
        onApplyWeight={(wt) => {
          if (plateTarget) {
            onUpdateSet(plateTarget.instanceId, plateTarget.setId, {
              weight: wt,
            });
          }
        }}
      />
    </div>
  );
}
