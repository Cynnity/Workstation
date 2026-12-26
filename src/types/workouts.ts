export type UnitSystem = "lb" | "kg";

export type MuscleGroupId =
  | "chest"
  | "front_delts"
  | "side_delts"
  | "rear_delts"
  | "biceps"
  | "triceps"
  | "forearms"
  | "abs"
  | "obliques"
  | "lats"
  | "upper_back"
  | "traps"
  | "lower_back"
  | "glutes"
  | "quads"
  | "hamstrings"
  | "calves";

export type EquipmentType =
  | "Barbell"
  | "Dumbbell"
  | "Cable"
  | "Machine"
  | "Smith"
  | "Bodyweight";

export interface ExerciseDef {
  id: string;
  name: string;
  equipment: EquipmentType;
  primaryMuscles: MuscleGroupId[];
  secondaryMuscles: MuscleGroupId[];
  /**
   * 1RM / Bodyweight multiplier representing Gold II (solid intermediate lifter).
   * Used to scale Bronze → Champion strength standards smoothly per exercise.
   */
  standardRatio: number;
  /** True for rep-based BW movements (push-ups, pull-ups, planks) */
  isBodyweight?: boolean;
  isCustom?: boolean;
  cue?: string;
}

export interface WorkoutSet {
  id: string;
  weight: number; // stored in current unit system (lb by default)
  reps: number;
  completed: boolean;
  isPr?: boolean;
}

export interface WorkoutExerciseInstance {
  id: string;
  exerciseId: string;
  sets: WorkoutSet[];
  note?: string;
}

export interface WorkoutTemplate {
  id: string;
  name: string;
  splitTag: string;
  description: string;
  exerciseIds: string[];
  defaultSets: number;
  isCustom?: boolean;
}

export interface ActiveWorkoutSession {
  id: string;
  name: string;
  startedAt: number;
  /** Accumulated active seconds prior to current running segment */
  elapsedSeconds: number;
  /** Timestamp (ms) when current running segment started, or null if paused */
  runningSince: number | null;
  exercises: WorkoutExerciseInstance[];
}

export interface CompletedWorkout {
  id: string;
  name: string;
  date: string; // YYYY-MM-DD
  durationSeconds: number;
  totalVolume: number; // lb or kg snapshot
  unit: UnitSystem;
  setsCompleted: number;
  prCount: number;
  exercises: WorkoutExerciseInstance[];
  musclesWorked: Record<string, number>;
  finishedAt: number;
}

export interface WorkoutStoreState {
  version: 1;
  unit: UnitSystem;
  bodyweightLb: number;
  customExercises: ExerciseDef[];
  templates: WorkoutTemplate[];
  activeSession: ActiveWorkoutSession | null;
  history: CompletedWorkout[];
  /** Best estimated 1RM in lb keyed by exerciseId */
  best1RmLb: Record<string, number>;
  updatedAt: number;
}

export type RankTierId =
  | "unranked"
  | "bronze"
  | "silver"
  | "gold"
  | "platinum"
  | "emerald"
  | "diamond"
  | "champion";

export interface RankInfo {
  tier: RankTierId;
  label: string; // e.g. "Gold II"
  division: "" | "I" | "II" | "III";
  color: string;
  glow: string;
  /** 0..1 progress inside the entire ladder (0 = Unranked, 1 = Champion) */
  score: number;
  /** 0..1 progress to the next division/tier */
  nextProgress: number;
  nextLabel: string | null;
  e1RmLb: number;
}
