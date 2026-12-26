import { useState } from "react";
import { motion } from "motion/react";
import {
  Braces,
  Dumbbell,
  Flame,
  History,
  Library,
  Pencil,
  Trash2,
  Trophy,
} from "lucide-react";
import { useConfirm } from "@/components/ConfirmDialog";
import { MUSCLE_LABELS } from "@/lib/exercises";
import {
  formatDurationClock,
  type useWorkoutTracker,
} from "@/hooks/useWorkoutTracker";
import type { CompletedWorkout, MuscleGroupId } from "@/types/workouts";
import { ActiveWorkoutPanel } from "./ActiveWorkoutPanel";
import { EditWorkoutDialog } from "./EditWorkoutDialog";
import { ExerciseLibrary } from "./ExerciseLibrary";
import { RanksDashboard } from "./RanksDashboard";

type WorkoutTab = "train" | "library" | "ranks" | "history";

interface WorkoutsViewProps {
  tracker: ReturnType<typeof useWorkoutTracker>;
}

const TABS: {
  id: WorkoutTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "train", label: "Train", icon: Dumbbell },
  { id: "library", label: "Library", icon: Library },
  { id: "ranks", label: "Ranks", icon: Trophy },
  { id: "history", label: "History", icon: History },
];

export function WorkoutsView({ tracker }: WorkoutsViewProps) {
  const [tab, setTab] = useState<WorkoutTab>("train");
  const [editing, setEditing] = useState<CompletedWorkout | null>(null);
  const { state } = tracker;
  const confirm = useConfirm();

  async function handleResetRanks() {
    const ok = await confirm({
      title: "Reset ranks and history?",
      description: `All ${state.history.length} logged workouts and every personal record will be deleted. This can't be undone.`,
      confirmLabel: "Reset everything",
    });
    if (ok) tracker.resetAllRanks();
  }

  const totalPrs = state.history.reduce((s, h) => s + h.prCount, 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-4"
    >
      {/* Top Sub-Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-0.5 rounded-full border border-white/[0.08] p-1"
          style={{ backgroundColor: "var(--bg-sidebar)" }}
          role="group"
          aria-label="Workout sections"
        >
          {TABS.map((t) => {
            const active = tab === t.id;
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={active}
                onClick={() => setTab(t.id)}
                className={`relative inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors ${
                  active
                    ? "text-[#ececea]"
                    : "text-[#a1a19e] hover:text-[#ececea]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="workouts-subtab-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full border border-white/[0.1] bg-white/[0.08]"
                  />
                )}
                <Icon className="relative z-10 h-3.5 w-3.5" />
                <span className="relative z-10">{t.label}</span>
                {t.id === "train" && state.activeSession && (
                  <span
                    className="relative z-10 h-1.5 w-1.5 animate-pulse rounded-full"
                    style={{ backgroundColor: "var(--ws-accent)" }}
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {/* Quick Overall Rank chip */}
          <button
            type="button"
            onClick={() => setTab("ranks")}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.09] px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors hover:border-white/[0.2]"
            style={{
              backgroundColor: tracker.overallRank.glow,
              color: tracker.overallRank.color,
            }}
          >
            <Trophy className="h-3 w-3" />
            {tracker.overallRank.label}
          </button>

          <span
            className="hidden items-center gap-1.5 rounded-full border border-white/[0.08] px-2.5 py-1 font-mono text-[10px] text-[#a1a19e] sm:inline-flex"
            style={{ backgroundColor: "var(--bg-sidebar)" }}
          >
            <Braces
              className="h-3 w-3"
              style={{ color: "var(--ws-accent)" }}
            />
            data/workouts-pro.json
          </span>
        </div>
      </div>

      {/* Resume banner when browsing other subtabs during active workout */}
      {state.activeSession && tab !== "train" && (
        <button
          type="button"
          onClick={() => setTab("train")}
          className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/[0.12] px-4 py-2.5 text-left transition-colors hover:border-white/[0.22]"
          style={{ backgroundColor: "var(--ws-accent-soft)" }}
        >
          <div className="flex items-center gap-2 text-[12px] font-medium text-[#ececea]">
            <span
              className={`h-2 w-2 rounded-full ${
                tracker.isTimerRunning ? "animate-pulse" : ""
              }`}
              style={{ backgroundColor: "var(--ws-accent)" }}
            />
            <span>Active: {state.activeSession.name}</span>
          </div>
          <span
            className="font-mono text-[13px] font-semibold"
            style={{ color: "var(--ws-accent)" }}
          >
            {formatDurationClock(tracker.liveElapsedSeconds)} · Resume
          </span>
        </button>
      )}

      {/* Subtab Views */}
      {tab === "train" && (
        <ActiveWorkoutPanel
          session={state.activeSession}
          templates={state.templates}
          history={state.history}
          allExercises={tracker.allExercises}
          exerciseMap={tracker.exerciseMap}
          best1RmLb={state.best1RmLb}
          bodyweightLb={state.bodyweightLb}
          unit={state.unit}
          elapsedSeconds={tracker.liveElapsedSeconds}
          isTimerRunning={tracker.isTimerRunning}
          restSecondsLeft={tracker.restSecondsLeft}
          onSetRestSeconds={tracker.setRestSecondsLeft}
          onStartTemplate={tracker.startTemplate}
          onStartEmpty={() => tracker.startEmptyWorkout()}
          onRenameSession={tracker.renameActiveSession}
          onToggleTimer={tracker.togglePauseTimer}
          onAdjustTimer={tracker.adjustTimerSeconds}
          onSetTimerSeconds={tracker.setTimerSeconds}
          onAddExercise={tracker.addExerciseToSession}
          onRemoveExercise={tracker.removeExerciseFromSession}
          onAddSet={tracker.addSet}
          onRemoveSet={tracker.removeSet}
          onUpdateSet={tracker.updateSet}
          onToggleSetComplete={tracker.toggleSetComplete}
          onFinishWorkout={tracker.finishWorkout}
          onDiscardWorkout={tracker.discardWorkout}
          onSaveAsTemplate={tracker.saveActiveAsTemplate}
          onDeleteTemplate={tracker.deleteTemplate}
        />
      )}

      {tab === "library" && (
        <ExerciseLibrary
          exercises={tracker.allExercises}
          history={state.history}
          best1RmLb={state.best1RmLb}
          bodyweightLb={state.bodyweightLb}
          unit={state.unit}
          hasActiveSession={Boolean(state.activeSession)}
          onAddToActiveSession={(id) => {
            tracker.addExerciseToSession(id);
            setTab("train");
          }}
          onCreateCustomExercise={tracker.createCustomExercise}
        />
      )}

      {tab === "ranks" && (
        <RanksDashboard
          overallRank={tracker.overallRank}
          muscleRanks={tracker.muscleRanks}
          unit={state.unit}
          bodyweightLb={state.bodyweightLb}
          totalWorkouts={state.history.length}
          totalPrs={totalPrs}
          onSetUnit={tracker.setUnit}
          onSetBodyweight={tracker.setBodyweight}
          onResetAll={() => void handleResetRanks()}
        />
      )}

      {tab === "history" && (
        <div className="space-y-3">
          {state.history.length === 0 ? (
            <div
              className="rounded-2xl border border-dashed border-white/[0.1] px-6 py-12 text-center text-[13px] text-ink-muted"
              style={{ backgroundColor: "var(--bg-sidebar)" }}
            >
              No completed workouts logged yet. Start a session in Train to
              build your history and ranks!
            </div>
          ) : (
            state.history.map((entry) => (
              <article
                key={entry.id}
                className="group rounded-2xl border border-white/[0.08] p-4"
                style={{ backgroundColor: "var(--bg-card)" }}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-[15px] font-semibold text-[#ececea]">
                        {entry.name}
                      </h3>
                      {entry.prCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#d99b43]/15 px-2 py-0.5 font-mono text-[10px] font-medium text-[#d99b43]">
                          <Flame className="h-3 w-3" />
                          {entry.prCount} PR{entry.prCount === 1 ? "" : "s"}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-ink-muted">
                      {entry.date} · {formatDurationClock(entry.durationSeconds)}{" "}
                      · {entry.setsCompleted}{" "}
                      {entry.setsCompleted === 1 ? "set" : "sets"} ·{" "}
                      {entry.totalVolume.toLocaleString()} {entry.unit}
                    </p>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setEditing(entry)}
                      aria-label={`Edit ${entry.name}`}
                      className="rounded-lg p-1.5 text-[#a1a19e] reveal-on-hover transition-all hover:bg-white/[0.08] hover:text-[#ececea]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => tracker.deleteHistoryEntry(entry.id)}
                      aria-label={`Delete ${entry.name}`}
                      className="rounded-lg p-1.5 text-ink-muted reveal-on-hover transition-all hover:bg-red-500/15 hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {Object.keys(entry.musclesWorked).map((m) => (
                    <span
                      key={m}
                      className="rounded-md border border-white/[0.07] bg-white/[0.03] px-2 py-0.5 text-[10px] text-[#a1a19e]"
                    >
                      {MUSCLE_LABELS[m as MuscleGroupId] ?? m}
                    </span>
                  ))}
                </div>
              </article>
            ))
          )}
          <EditWorkoutDialog
            workout={editing}
            exerciseMap={tracker.exerciseMap}
            onClose={() => setEditing(null)}
            onSave={tracker.updateHistoryEntry}
          />
        </div>
      )}
    </motion.div>
  );
}
