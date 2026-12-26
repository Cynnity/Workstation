import { useCallback, useEffect, useMemo, useState } from "react";
import { getTodayDateKey } from "@/config/widgets";
import { useTodayKey } from "@/hooks/useNow";
import { useUndo } from "@/components/ToastProvider";
import { usePersistedState } from "@/hooks/usePersistedState";
import {
  COMMERCIAL_EXERCISES,
  DEFAULT_WORKOUT_TEMPLATES,
} from "@/lib/exercises";
import {
  convertWeight,
  estimate1RmLb,
  fromLb,
  getMuscleRanks,
  getOverallRank,
  toLb,
} from "@/lib/ranks";
import { makeId } from "@/lib/id";
import { removeById } from "@/lib/removeById";
import {
  editWorkout,
  summarizeExercises,
  type WorkoutEdit,
} from "@/lib/workoutStats";
import type {
  ActiveWorkoutSession,
  CompletedWorkout,
  ExerciseDef,
  MuscleGroupId,
  UnitSystem,
  WorkoutExerciseInstance,
  WorkoutSet,
  WorkoutStoreState,
  WorkoutTemplate,
} from "@/types/workouts";

function createStarterWorkoutState(): WorkoutStoreState {
  const now = Date.now();
  const day = (offset: number) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return getTodayDateKey(d);
  };

  // Light starter history so Liftoff-style ranks & heatmap look alive immediately
  const starterBest1RmLb: Record<string, number> = {
    "barbell-bench-press": 185,
    "incline-db-press": 140,
    "seated-db-shoulder-press": 100,
    "cable-lateral-raise": 32,
    "triceps-rope-pushdown": 85,
    "lat-pulldown": 160,
    "seated-cable-row": 155,
    "face-pulls": 70,
    "barbell-curl": 82,
    "barbell-back-squat": 235,
    "romanian-deadlift": 205,
    "standing-calf-raise": 210,
  };

  const starterHistory: CompletedWorkout[] = [
    {
      id: "hist-seed-1",
      name: "Push Day",
      date: day(-2),
      durationSeconds: 3180,
      totalVolume: 11420,
      unit: "lb",
      setsCompleted: 18,
      prCount: 2,
      musclesWorked: { chest: 6, front_delts: 6, side_delts: 3, triceps: 6 },
      exercises: [
        {
          id: "sx-1",
          exerciseId: "barbell-bench-press",
          sets: [
            { id: "ss-1", weight: 155, reps: 6, completed: true, isPr: true },
            { id: "ss-2", weight: 155, reps: 6, completed: true },
            { id: "ss-3", weight: 145, reps: 8, completed: true },
          ],
        },
        {
          id: "sx-2",
          exerciseId: "incline-db-press",
          sets: [
            { id: "ss-4", weight: 60, reps: 8, completed: true },
            { id: "ss-5", weight: 60, reps: 8, completed: true },
            { id: "ss-6", weight: 55, reps: 10, completed: true },
          ],
        },
      ],
      finishedAt: now - 86_400_000 * 2,
    },
    {
      id: "hist-seed-2",
      name: "Pull Day",
      date: day(-4),
      durationSeconds: 2940,
      totalVolume: 10680,
      unit: "lb",
      setsCompleted: 16,
      prCount: 1,
      musclesWorked: { lats: 6, upper_back: 6, rear_delts: 3, biceps: 6 },
      exercises: [
        {
          id: "sx-3",
          exerciseId: "lat-pulldown",
          sets: [
            { id: "ss-7", weight: 130, reps: 8, completed: true, isPr: true },
            { id: "ss-8", weight: 130, reps: 8, completed: true },
            { id: "ss-9", weight: 120, reps: 10, completed: true },
          ],
        },
      ],
      finishedAt: now - 86_400_000 * 4,
    },
  ];

  return {
    version: 1,
    unit: "lb",
    bodyweightLb: 175,
    customExercises: [],
    templates: DEFAULT_WORKOUT_TEMPLATES,
    activeSession: null,
    history: starterHistory,
    best1RmLb: starterBest1RmLb,
    updatedAt: now,
  };
}

export function formatDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function useWorkoutTracker(onWorkoutCompleted?: () => void) {
  const { state, settled, update: persist } =
    usePersistedState<WorkoutStoreState>({
      fileName: "workouts-pro.json",
      createInitial: createStarterWorkoutState,
      isValid: (stored) =>
        stored.version === 1 && Array.isArray(stored.templates),
    });
  const undo = useUndo();
  const [tickNow, setTickNow] = useState(() => Date.now());
  /** Wall-clock end of the current rest, so it stays right in the background */
  const [restEndsAt, setRestEndsAt] = useState<number | null>(null);
  const restSecondsLeft = restEndsAt
    ? Math.max(0, Math.ceil((restEndsAt - tickNow) / 1000))
    : 0;

  const setRestSecondsLeft = useCallback((seconds: number) => {
    const now = Date.now();
    setTickNow(now);
    setRestEndsAt(seconds > 0 ? now + seconds * 1000 : null);
  }, []);

  // Tick every second while active session is running OR rest timer active
  const needsTick =
    state.activeSession?.runningSince != null || restSecondsLeft > 0;
  useEffect(() => {
    if (!needsTick) return;
    const tick = () => setTickNow(Date.now());
    const id = window.setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [needsTick]);

  const allExercises = useMemo(
    () => [...COMMERCIAL_EXERCISES, ...state.customExercises],
    [state.customExercises],
  );

  const exerciseMap = useMemo(() => {
    const map = new Map<string, ExerciseDef>();
    for (const ex of allExercises) map.set(ex.id, ex);
    return map;
  }, [allExercises]);

  const muscleRanks = useMemo(
    () => getMuscleRanks(allExercises, state.best1RmLb, state.bodyweightLb),
    [allExercises, state.best1RmLb, state.bodyweightLb],
  );

  const overallRank = useMemo(() => getOverallRank(muscleRanks), [muscleRanks]);

  // Live computed workout duration in seconds
  const liveElapsedSeconds = useMemo(() => {
    const s = state.activeSession;
    if (!s) return 0;
    if (s.runningSince == null) return s.elapsedSeconds;
    const delta = Math.max(0, Math.floor((tickNow - s.runningSince) / 1000));
    return s.elapsedSeconds + delta;
  }, [state.activeSession, tickNow]);

  const isTimerRunning = state.activeSession?.runningSince != null;

  // Helpers to prefill weight from last history or PR estimate
  const getDefaultWeightForExercise = useCallback(
    (exerciseId: string, unit: UnitSystem): number => {
      const ex = exerciseMap.get(exerciseId);
      if (ex?.isBodyweight) return 0;
      for (const h of state.history) {
        const match = h.exercises.find((e) => e.exerciseId === exerciseId);
        const lastSet = match?.sets.find((s) => s.weight > 0);
        if (lastSet) {
          const lb = toLb(lastSet.weight, h.unit);
          return Math.round(fromLb(lb, unit) / 2.5) * 2.5;
        }
      }
      const bestLb = state.best1RmLb[exerciseId];
      if (bestLb) {
        return Math.round(fromLb(bestLb * 0.78, unit) / 5) * 5;
      }
      return unit === "kg" ? 20 : 45;
    },
    [exerciseMap, state.history, state.best1RmLb],
  );

  const startTemplate = useCallback(
    (template: WorkoutTemplate) => {
      const now = Date.now();
      const instances: WorkoutExerciseInstance[] = template.exerciseIds.map(
        (exerciseId) => {
          const defaultWeight = getDefaultWeightForExercise(
            exerciseId,
            state.unit,
          );
          const sets: WorkoutSet[] = Array.from(
            { length: template.defaultSets },
            () => ({
              id: makeId("set"),
              weight: defaultWeight,
              reps: 8,
              completed: false,
            }),
          );
          return {
            id: makeId("wx"),
            exerciseId,
            sets,
          };
        },
      );
      const session: ActiveWorkoutSession = {
        id: makeId("sess"),
        name: template.name,
        startedAt: now,
        elapsedSeconds: 0,
        runningSince: now,
        exercises: instances,
      };
      persist((prev) => ({ ...prev, activeSession: session }));
      setTickNow(now);
    },
    [getDefaultWeightForExercise, state.unit, persist],
  );

  const startEmptyWorkout = useCallback(
    (name = "Custom Workout") => {
      const now = Date.now();
      persist((prev) => ({
        ...prev,
        activeSession: {
          id: makeId("sess"),
          name,
          startedAt: now,
          elapsedSeconds: 0,
          runningSince: now,
          exercises: [],
        },
      }));
      setTickNow(now);
    },
    [persist],
  );

  const renameActiveSession = useCallback(
    (name: string) => {
      persist((prev) =>
        prev.activeSession
          ? { ...prev, activeSession: { ...prev.activeSession, name } }
          : prev,
      );
    },
    [persist],
  );

  const togglePauseTimer = useCallback(() => {
    const now = Date.now();
    persist((prev) => {
      const s = prev.activeSession;
      if (!s) return prev;
      if (s.runningSince != null) {
        const delta = Math.max(0, Math.floor((now - s.runningSince) / 1000));
        return {
          ...prev,
          activeSession: {
            ...s,
            elapsedSeconds: s.elapsedSeconds + delta,
            runningSince: null,
          },
        };
      }
      return {
        ...prev,
        activeSession: {
          ...s,
          runningSince: now,
        },
      };
    });
    setTickNow(now);
  }, [persist]);

  const setTimerSeconds = useCallback(
    (seconds: number) => {
      const safe = Math.max(0, Math.floor(seconds));
      const now = Date.now();
      persist((prev) => {
        const s = prev.activeSession;
        if (!s) return prev;
        return {
          ...prev,
          activeSession: {
            ...s,
            elapsedSeconds: safe,
            runningSince: s.runningSince != null ? now : null,
          },
        };
      });
      setTickNow(now);
    },
    [persist],
  );

  const adjustTimerSeconds = useCallback(
    (delta: number) => {
      setTimerSeconds(liveElapsedSeconds + delta);
    },
    [liveElapsedSeconds, setTimerSeconds],
  );

  const addExerciseToSession = useCallback(
    (exerciseId: string) => {
      const defaultWeight = getDefaultWeightForExercise(exerciseId, state.unit);
      persist((prev) => {
        if (!prev.activeSession) return prev;
        const instance: WorkoutExerciseInstance = {
          id: makeId("wx"),
          exerciseId,
          sets: [
            { id: makeId("set"), weight: defaultWeight, reps: 8, completed: false },
            { id: makeId("set"), weight: defaultWeight, reps: 8, completed: false },
            { id: makeId("set"), weight: defaultWeight, reps: 8, completed: false },
          ],
        };
        return {
          ...prev,
          activeSession: {
            ...prev.activeSession,
            exercises: [...prev.activeSession.exercises, instance],
          },
        };
      });
    },
    [getDefaultWeightForExercise, state.unit, persist],
  );

  const removeExerciseFromSession = useCallback(
    (instanceId: string) => {
      persist((prev) =>
        prev.activeSession
          ? {
              ...prev,
              activeSession: {
                ...prev.activeSession,
                exercises: prev.activeSession.exercises.filter(
                  (e) => e.id !== instanceId,
                ),
              },
            }
          : prev,
      );
    },
    [persist],
  );

  const addSet = useCallback(
    (instanceId: string) => {
      persist((prev) => {
        if (!prev.activeSession) return prev;
        return {
          ...prev,
          activeSession: {
            ...prev.activeSession,
            exercises: prev.activeSession.exercises.map((ex) => {
              if (ex.id !== instanceId) return ex;
              const last = ex.sets[ex.sets.length - 1];
              return {
                ...ex,
                sets: [
                  ...ex.sets,
                  {
                    id: makeId("set"),
                    weight: last?.weight ?? (prev.unit === "kg" ? 20 : 45),
                    reps: last?.reps ?? 8,
                    completed: false,
                  },
                ],
              };
            }),
          },
        };
      });
    },
    [persist],
  );

  const removeSet = useCallback(
    (instanceId: string, setId: string) => {
      persist((prev) => {
        if (!prev.activeSession) return prev;
        return {
          ...prev,
          activeSession: {
            ...prev.activeSession,
            exercises: prev.activeSession.exercises.map((ex) => {
              if (ex.id !== instanceId) return ex;
              return {
                ...ex,
                sets: ex.sets.filter((s) => s.id !== setId),
              };
            }),
          },
        };
      });
    },
    [persist],
  );

  const updateSet = useCallback(
    (
      instanceId: string,
      setId: string,
      patch: Partial<Pick<WorkoutSet, "weight" | "reps">>,
    ) => {
      persist((prev) => {
        if (!prev.activeSession) return prev;
        return {
          ...prev,
          activeSession: {
            ...prev.activeSession,
            exercises: prev.activeSession.exercises.map((ex) => {
              if (ex.id !== instanceId) return ex;
              return {
                ...ex,
                sets: ex.sets.map((s) =>
                  s.id === setId ? { ...s, ...patch } : s,
                ),
              };
            }),
          },
        };
      });
    },
    [persist],
  );

  const toggleSetComplete = useCallback(
    (instanceId: string, setId: string, startRest = true) => {
      const wasCompleted = state.activeSession?.exercises
        .find((ex) => ex.id === instanceId)
        ?.sets.find((s) => s.id === setId)?.completed;
      if (startRest && wasCompleted === false) setRestSecondsLeft(90);

      persist((prev) => {
        if (!prev.activeSession) return prev;
        return {
          ...prev,
          activeSession: {
            ...prev.activeSession,
            exercises: prev.activeSession.exercises.map((ex) => {
              if (ex.id !== instanceId) return ex;
              const def = exerciseMap.get(ex.exerciseId);
              const prevBest = prev.best1RmLb[ex.exerciseId] ?? 0;

              return {
                ...ex,
                sets: ex.sets.map((s) => {
                  if (s.id !== setId) return s;
                  const nextDone = !s.completed;
                  let isPr = false;
                  if (nextDone && def) {
                    const e1 = estimate1RmLb(
                      s.weight,
                      s.reps,
                      prev.unit,
                      def,
                      prev.bodyweightLb,
                    );
                    if (e1 > prevBest && e1 > 0) {
                      isPr = true;
                    }
                  }
                  return { ...s, completed: nextDone, isPr };
                }),
              };
            }),
          },
        };
      });
    },
    [exerciseMap, persist, setRestSecondsLeft, state.activeSession],
  );

  const finishWorkout = useCallback((): CompletedWorkout | null => {
    const s = state.activeSession;
    if (!s) return null;
    const duration = liveElapsedSeconds;
    const nextBest = { ...state.best1RmLb };
    let prCount = 0;

    // Unticked sets were never performed, so they don't belong in history
    const performed = s.exercises
      .map((ex) => ({ ...ex, sets: ex.sets.filter((set) => set.completed) }))
      .filter((ex) => ex.sets.length > 0);

    for (const ex of performed) {
      const def = exerciseMap.get(ex.exerciseId);
      const previousBest = nextBest[ex.exerciseId] ?? 0;
      for (const set of ex.sets) {
        if (def) {
          const e1 = estimate1RmLb(
            set.weight,
            set.reps,
            state.unit,
            def,
            state.bodyweightLb,
          );
          if (e1 > (nextBest[ex.exerciseId] ?? 0)) {
            nextBest[ex.exerciseId] = Math.round(e1 * 10) / 10;
          }
        }
      }
      // One PR per lift, however many ramp-up sets beat the old best
      if ((nextBest[ex.exerciseId] ?? 0) > previousBest) prCount += 1;
    }

    const completed: CompletedWorkout = {
      id: makeId("hist"),
      name: s.name.trim() || "Workout",
      date: getTodayDateKey(),
      durationSeconds: duration,
      ...summarizeExercises(performed, exerciseMap),
      unit: state.unit,
      prCount,
      exercises: performed,
      finishedAt: Date.now(),
    };

    persist((prev) => ({
      ...prev,
      activeSession: null,
      best1RmLb: nextBest,
      history: [completed, ...prev.history],
    }));
    setRestSecondsLeft(0);
    onWorkoutCompleted?.();
    return completed;
  }, [
    state,
    liveElapsedSeconds,
    exerciseMap,
    persist,
    onWorkoutCompleted,
    setRestSecondsLeft,
  ]);

  const discardWorkout = useCallback(() => {
    persist((prev) => ({ ...prev, activeSession: null }));
    setRestSecondsLeft(0);
  }, [persist, setRestSecondsLeft]);

  const createCustomExercise = useCallback(
    (input: {
      name: string;
      equipment: ExerciseDef["equipment"];
      primaryMuscles: MuscleGroupId[];
      secondaryMuscles: MuscleGroupId[];
      isBodyweight?: boolean;
    }) => {
      const ex: ExerciseDef = {
        id: makeId("cust"),
        name: input.name.trim(),
        equipment: input.equipment,
        primaryMuscles: input.primaryMuscles,
        secondaryMuscles: input.secondaryMuscles,
        standardRatio: input.isBodyweight ? 1.0 : 0.75,
        isBodyweight: input.isBodyweight,
        isCustom: true,
      };
      persist((prev) => ({
        ...prev,
        customExercises: [...prev.customExercises, ex],
      }));
      return ex;
    },
    [persist],
  );

  const setUnit = useCallback(
    (unit: UnitSystem) => {
      persist((prev) => {
        if (prev.unit === unit) return prev;
        const session = prev.activeSession;
        return {
          ...prev,
          unit,
          // Sets are stored in the display unit, so a live session converts too
          activeSession: session && {
            ...session,
            exercises: session.exercises.map((ex) => ({
              ...ex,
              sets: ex.sets.map((set) => ({
                ...set,
                weight: convertWeight(set.weight, prev.unit, unit),
              })),
            })),
          },
        };
      });
    },
    [persist],
  );

  const setBodyweight = useCallback(
    (value: number, unit: UnitSystem) => {
      const lb = Math.max(50, Math.round(toLb(value, unit)));
      persist((prev) => ({ ...prev, bodyweightLb: lb }));
    },
    [persist],
  );

  const deleteHistoryEntry = useCallback(
    (id: string) => {
      persist((prev) => {
        const { rest, removed, restore } = removeById(prev.history, id);
        if (removed) {
          undo(removed.name, () =>
            persist((now) => ({ ...now, history: restore(now.history) })),
          );
        }
        return { ...prev, history: rest };
      });
    },
    [persist, undo],
  );

  const updateHistoryEntry = useCallback(
    (id: string, edit: WorkoutEdit) => {
      persist((prev) => editWorkout(prev, id, edit, exerciseMap));
    },
    [persist, exerciseMap],
  );

  const resetAllRanks = useCallback(() => {
    persist((prev) => ({
      ...prev,
      best1RmLb: {},
      history: [],
    }));
  }, [persist]);

  const saveActiveAsTemplate = useCallback(() => {
    const s = state.activeSession;
    if (!s || s.exercises.length === 0) return null;
    const tpl: WorkoutTemplate = {
      id: makeId("tpl"),
      name: s.name.trim() || "Custom Template",
      splitTag: "Custom",
      description: `Saved from live workout (${s.exercises.length} lifts).`,
      exerciseIds: s.exercises.map((e) => e.exerciseId),
      defaultSets: Math.max(1, s.exercises[0]?.sets.length ?? 3),
      isCustom: true,
    };
    persist((prev) => ({
      ...prev,
      templates: [tpl, ...prev.templates],
    }));
    return tpl;
  }, [state.activeSession, persist]);

  const deleteTemplate = useCallback(
    (id: string) => {
      persist((prev) => {
        const { rest, removed, restore } = removeById(prev.templates, id);
        if (removed) {
          undo(removed.name, () =>
            persist((now) => ({ ...now, templates: restore(now.templates) })),
          );
        }
        return { ...prev, templates: rest };
      });
    },
    [persist, undo],
  );

  const todayKey = useTodayKey();
  const workoutsLast7Days = useMemo(() => {
    const start = new Date(`${todayKey}T00:00:00`);
    start.setDate(start.getDate() - 6);
    const startKey = getTodayDateKey(start);
    return state.history.filter((h) => h.date >= startKey).length;
  }, [state.history, todayKey]);

  return {
    settled,
    workoutsLast7Days,
    deleteTemplate,
    state,
    allExercises,
    exerciseMap,
    muscleRanks,
    overallRank,
    liveElapsedSeconds,
    isTimerRunning,
    restSecondsLeft,
    setRestSecondsLeft,
    startTemplate,
    startEmptyWorkout,
    renameActiveSession,
    togglePauseTimer,
    setTimerSeconds,
    adjustTimerSeconds,
    addExerciseToSession,
    removeExerciseFromSession,
    addSet,
    removeSet,
    updateSet,
    toggleSetComplete,
    finishWorkout,
    discardWorkout,
    createCustomExercise,
    setUnit,
    setBodyweight,
    deleteHistoryEntry,
    updateHistoryEntry,
    resetAllRanks,
    saveActiveAsTemplate,
  };
}
