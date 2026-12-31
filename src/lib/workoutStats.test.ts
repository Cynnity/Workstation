import { describe, expect, it } from "vitest";
import { convertWeight } from "./ranks";
import { editSets, editWorkout, lastSetsOf, strengthHistory } from "./workoutStats";
import type {
  CompletedWorkout,
  ExerciseDef,
  WorkoutStoreState,
} from "@/types/workouts";

const bench: ExerciseDef = {
  id: "bench",
  name: "Bench",
  equipment: "Barbell",
  primaryMuscles: ["chest"],
  secondaryMuscles: [],
  standardRatio: 1,
};
const map = new Map([[bench.id, bench]]);

const workout = (
  id: string,
  date: string,
  sets: [number, number][],
  unit: "lb" | "kg" = "lb",
): CompletedWorkout => ({
  id,
  name: id,
  date,
  durationSeconds: 60,
  totalVolume: 0,
  unit,
  setsCompleted: sets.length,
  prCount: 0,
  musclesWorked: {},
  finishedAt: Date.parse(`${date}T12:00:00Z`),
  exercises: [
    {
      id: `${id}-x`,
      exerciseId: "bench",
      sets: sets.map(([weight, reps], i) => ({
        id: `${id}-${i}`,
        weight,
        reps,
        completed: true,
      })),
    },
  ],
});

const state = (history: CompletedWorkout[], best: number): WorkoutStoreState => ({
  version: 1,
  unit: "lb",
  bodyweightLb: 180,
  customExercises: [],
  templates: [],
  activeSession: null,
  history,
  best1RmLb: { bench: best },
  updatedAt: 0,
});

const edit = (w: CompletedWorkout, sets: [number, number][], date = w.date) => ({
  name: w.name,
  date,
  durationSeconds: w.durationSeconds,
  exercises: workout(w.id, date, sets).exercises,
});

describe("editWorkout", () => {
  const older = workout("a", "2026-06-01", [[100, 1]]);
  const typo = workout("b", "2026-06-03", [[900, 1]]);

  it("lowers a record that came from a typo", () => {
    const next = editWorkout(state([typo, older], 900), "b", edit(typo, [[90, 1]]), map);
    expect(next.best1RmLb.bench).toBe(100);
    expect(next.history[0]).toMatchObject({ totalVolume: 90, setsCompleted: 1, prCount: 0 });
  });

  it("keeps a record this workout never held", () => {
    const next = editWorkout(state([typo, older], 1000), "b", edit(typo, [[90, 1]]), map);
    expect(next.best1RmLb.bench).toBe(1000);
  });

  it("raises the record and marks one set", () => {
    const next = editWorkout(state([typo, older], 900), "b", edit(typo, [[950, 1], [950, 1]]), map);
    expect(next.best1RmLb.bench).toBe(950);
    expect(next.history[0].prCount).toBe(1);
    expect(next.history[0].exercises[0].sets.map((s) => s.isPr)).toEqual([true, false]);
  });

  it("drops emptied exercises and re-sorts after a date change", () => {
    const next = editWorkout(state([typo, older], 900), "b", edit(typo, [], "2026-05-01"), map);
    expect(next.history.map((h) => h.id)).toEqual(["a", "b"]);
    expect(next.history[1].exercises).toEqual([]);
    expect(next.best1RmLb.bench).toBe(100);
  });
});

describe("history lookups", () => {
  const history = [
    workout("c", "2026-06-05", [[60, 5], [50, 8]], "kg"),
    workout("a", "2026-06-01", [[100, 1]]),
  ];

  it("charts the best set of each workout, oldest first", () => {
    const points = strengthHistory(history, bench, 180);
    expect(points.map((p) => p.date)).toEqual(["2026-06-01", "2026-06-05"]);
    expect(points[1].bestLb).toBeCloseTo(154.3, 1);
  });

  it("gives last time's sets in the current unit", () => {
    expect(lastSetsOf(history, "bench", "lb")).toEqual([
      { weight: 132.5, reps: 5 },
      { weight: 110, reps: 8 },
    ]);
    expect(lastSetsOf(history, "squat", "lb")).toEqual([]);
  });
});

it("converts lb to kg and back without drift", () => {
  for (const lb of [2.5, 45, 132.5, 225, 315]) {
    expect(convertWeight(convertWeight(lb, "lb", "kg"), "kg", "lb")).toBe(lb);
  }
});

describe("editing sets in the running workout", () => {
  const set = (id: string) => ({ id, weight: 100, reps: 5, completed: false });
  const state = {
    activeSession: {
      exercises: [
        { id: "a", exerciseId: "bench", sets: [set("1"), set("2")] },
        { id: "b", exerciseId: "bench", sets: [set("3")] },
      ],
    },
  } as unknown as WorkoutStoreState;

  it("changes only the exercise asked for", () => {
    const next = editSets(state, "a", (sets) => sets.filter((s) => s.id !== "1"));
    expect(next.activeSession?.exercises.map((e) => e.sets.map((s) => s.id))).toEqual([["2"], ["3"]]);
    expect(state.activeSession?.exercises[0].sets).toHaveLength(2);
  });

  it("does nothing without a workout", () => {
    const idle = { ...state, activeSession: null };
    expect(editSets(idle, "a", () => [])).toBe(idle);
  });
});
