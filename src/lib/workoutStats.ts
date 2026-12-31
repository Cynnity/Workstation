import { convertWeight, estimate1RmLb } from "@/lib/ranks";
import type {
  CompletedWorkout,
  ExerciseDef,
  UnitSystem,
  WorkoutExerciseInstance,
  WorkoutSet,
  WorkoutStoreState,
} from "@/types/workouts";

type ExerciseMap = Map<string, ExerciseDef>;

const round1 = (value: number) => Math.round(value * 10) / 10;

/** Changes the sets of one exercise in the running workout. */
export function editSets(
  state: WorkoutStoreState,
  instanceId: string,
  change: (sets: WorkoutSet[], exercise: WorkoutExerciseInstance) => WorkoutSet[],
): WorkoutStoreState {
  const session = state.activeSession;
  if (!session) return state;
  return {
    ...state,
    activeSession: {
      ...session,
      exercises: session.exercises.map((ex) =>
        ex.id === instanceId ? { ...ex, sets: change(ex.sets, ex) } : ex,
      ),
    },
  };
}

export function summarizeExercises(
  exercises: WorkoutExerciseInstance[],
  exerciseMap: ExerciseMap,
) {
  let totalVolume = 0;
  let setsCompleted = 0;
  const musclesWorked: Record<string, number> = {};
  for (const ex of exercises) {
    const muscles = exerciseMap.get(ex.exerciseId)?.primaryMuscles ?? [];
    for (const set of ex.sets) {
      setsCompleted += 1;
      totalVolume += set.weight * set.reps;
      for (const m of muscles) musclesWorked[m] = (musclesWorked[m] ?? 0) + 1;
    }
  }
  return {
    totalVolume: Math.round(totalVolume),
    setsCompleted,
    musclesWorked,
  };
}

/** Best estimated 1RM (lb) for one exercise in one workout; 0 when not done. */
export function workoutBestLb(
  workout: Pick<CompletedWorkout, "exercises" | "unit">,
  def: ExerciseDef,
  bodyweightLb: number,
): number {
  let best = 0;
  for (const ex of workout.exercises) {
    if (ex.exerciseId !== def.id) continue;
    for (const set of ex.sets) {
      best = Math.max(
        best,
        estimate1RmLb(set.weight, set.reps, workout.unit, def, bodyweightLb),
      );
    }
  }
  return round1(best);
}

export interface StrengthPoint {
  id: string;
  date: string;
  bestLb: number;
}

/** One point per workout that included the exercise, oldest first. */
export function strengthHistory(
  history: CompletedWorkout[],
  def: ExerciseDef,
  bodyweightLb: number,
): StrengthPoint[] {
  return history
    .map((h) => ({
      id: h.id,
      date: h.date,
      finishedAt: h.finishedAt,
      bestLb: workoutBestLb(h, def, bodyweightLb),
    }))
    .filter((p) => p.bestLb > 0)
    .sort((a, b) => a.date.localeCompare(b.date) || a.finishedAt - b.finishedAt)
    .map(({ id, date, bestLb }) => ({ id, date, bestLb }));
}

/** Sets from the most recent workout with this exercise, in the given unit. */
export function lastSetsOf(
  history: CompletedWorkout[],
  exerciseId: string,
  unit: UnitSystem,
): Pick<WorkoutSet, "weight" | "reps">[] {
  for (const workout of history) {
    const sets = workout.exercises
      .filter((ex) => ex.exerciseId === exerciseId)
      .flatMap((ex) => ex.sets);
    if (sets.length > 0) {
      return sets.map((s) => ({
        weight: convertWeight(s.weight, workout.unit, unit),
        reps: s.reps,
      }));
    }
  }
  return [];
}

export type WorkoutEdit = Pick<
  CompletedWorkout,
  "name" | "date" | "durationSeconds" | "exercises"
>;

/**
 * Applies a correction to a past workout and brings its totals, records and
 * the personal bests in line with it.
 */
export function editWorkout(
  state: WorkoutStoreState,
  id: string,
  edit: WorkoutEdit,
  exerciseMap: ExerciseMap,
): WorkoutStoreState {
  const old = state.history.find((h) => h.id === id);
  if (!old) return state;

  const dayShift =
    Date.parse(`${edit.date}T00:00:00Z`) - Date.parse(`${old.date}T00:00:00Z`);
  const finishedAt = old.finishedAt + (Number.isFinite(dayShift) ? dayShift : 0);
  const others = state.history.filter((h) => h.id !== id);
  const performed = edit.exercises.filter((ex) => ex.sets.length > 0);

  let prCount = 0;
  const bests = { ...state.best1RmLb };
  const touched = new Set(
    [...old.exercises, ...performed].map((ex) => ex.exerciseId),
  );
  const records = new Map<string, number>();

  for (const exerciseId of touched) {
    const def = exerciseMap.get(exerciseId);
    if (!def) continue;
    const bestIn = (h: Pick<CompletedWorkout, "exercises" | "unit">) =>
      workoutBestLb(h, def, state.bodyweightLb);
    const oldBest = bestIn(old);
    const newBest = bestIn({ exercises: performed, unit: old.unit });
    const current = bests[exerciseId] ?? 0;

    // Correcting a typo that had set the record must lower the record too
    const heldRecord = oldBest > 0 && oldBest >= current;
    const next = Math.max(
      newBest,
      heldRecord ? Math.max(0, ...others.map(bestIn)) : current,
    );
    if (next > 0) bests[exerciseId] = next;
    else delete bests[exerciseId];

    const earlier = Math.max(
      0,
      ...others.filter((h) => h.finishedAt < finishedAt).map(bestIn),
    );
    if (newBest > earlier) {
      prCount += 1;
      records.set(exerciseId, newBest);
    }
  }

  const exercises = performed.map((ex) => {
    const def = exerciseMap.get(ex.exerciseId);
    return {
      ...ex,
      sets: ex.sets.map((set) => {
        const value = def
          ? round1(
              estimate1RmLb(
                set.weight,
                set.reps,
                old.unit,
                def,
                state.bodyweightLb,
              ),
            )
          : 0;
        const isPr = value > 0 && records.get(ex.exerciseId) === value;
        // Equal sets share the record; only the first one is marked
        if (isPr) records.delete(ex.exerciseId);
        return { ...set, isPr };
      }),
    };
  });

  const updated: CompletedWorkout = {
    ...old,
    ...summarizeExercises(exercises, exerciseMap),
    name: edit.name.trim() || "Workout",
    date: edit.date,
    durationSeconds: Math.max(0, Math.round(edit.durationSeconds)),
    exercises,
    prCount,
    finishedAt,
  };
  return {
    ...state,
    best1RmLb: bests,
    history: [...others, updated].sort((a, b) => b.finishedAt - a.finishedAt),
  };
}
