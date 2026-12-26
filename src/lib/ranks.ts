import { ALL_MUSCLES } from "./exercises";
import type {
  ExerciseDef,
  MuscleGroupId,
  RankInfo,
  RankTierId,
  UnitSystem,
} from "@/types/workouts";

const TIERS: {
  id: RankTierId;
  name: string;
  /** Minimum ratio relative to exercise's Gold II standardRatio */
  minRatio: number;
  color: string;
  glow: string;
}[] = [
  { id: "bronze", name: "Bronze", minRatio: 0.35, color: "#b67c52", glow: "rgba(182,124,82,0.28)" },
  { id: "silver", name: "Silver", minRatio: 0.58, color: "#a8b3be", glow: "rgba(168,179,190,0.28)" },
  { id: "gold", name: "Gold", minRatio: 0.85, color: "#d9a94b", glow: "rgba(217,169,75,0.32)" },
  { id: "platinum", name: "Platinum", minRatio: 1.12, color: "#6ec7c9", glow: "rgba(110,199,201,0.3)" },
  { id: "emerald", name: "Emerald", minRatio: 1.38, color: "#5ec98f", glow: "rgba(94,201,143,0.3)" },
  { id: "diamond", name: "Diamond", minRatio: 1.62, color: "#8ba6f7", glow: "rgba(139,166,247,0.32)" },
  { id: "champion", name: "Champion", minRatio: 1.88, color: "#d4735a", glow: "rgba(212,115,90,0.36)" },
];

export const LB_PER_KG = 2.20462;

export function toLb(weight: number, unit: UnitSystem): number {
  return unit === "kg" ? weight * LB_PER_KG : weight;
}

export function fromLb(weightLb: number, unit: UnitSystem): number {
  return unit === "kg" ? weightLb / LB_PER_KG : weightLb;
}

/** Converts a set weight; the rounding steps let lb → kg → lb return the same value. */
export function convertWeight(
  weight: number,
  from: UnitSystem,
  to: UnitSystem,
): number {
  if (from === to) return weight;
  const converted = fromLb(toLb(weight, from), to);
  const step = to === "lb" ? 2 : 10;
  return Math.round(converted * step) / step;
}

/** Estimated 1RM using Epley formula; bodyweight movements include BW when weight=0 */
export function estimate1RmLb(
  weight: number,
  reps: number,
  unit: UnitSystem,
  exercise: ExerciseDef,
  bodyweightLb: number,
): number {
  if (reps <= 0) return 0;
  const externalLb = toLb(Math.max(0, weight), unit);
  const loadLb = exercise.isBodyweight ? externalLb + bodyweightLb * 0.72 : externalLb;
  if (loadLb <= 0) return 0;
  if (reps === 1) return loadLb;
  return loadLb * (1 + Math.min(reps, 30) / 30);
}

/** Converts normalized ratio (where 1.0 = Gold II) into a Liftoff-style RankInfo */
export function rankFromNormalizedRatio(
  normalized: number,
  e1RmLb = 0,
): RankInfo {
  if (normalized <= 0) {
    return {
      tier: "unranked",
      label: "Unranked",
      division: "",
      color: "#8c8c88",
      glow: "rgba(110,110,107,0.18)",
      score: 0,
      nextProgress: 0,
      nextLabel: "Bronze I",
      e1RmLb,
    };
  }

  let tierIdx = 0;
  for (let i = 0; i < TIERS.length; i++) {
    if (normalized >= TIERS[i].minRatio) tierIdx = i;
  }

  const tier = TIERS[tierIdx];
  const nextTier = TIERS[tierIdx + 1];

  if (!nextTier) {
    return {
      tier: tier.id,
      label: `${tier.name} III`,
      division: "III",
      color: tier.color,
      glow: tier.glow,
      score: 1,
      nextProgress: 1,
      nextLabel: null,
      e1RmLb,
    };
  }

  const span = nextTier.minRatio - tier.minRatio;
  const posInTier = Math.max(0, Math.min(0.9999, (normalized - tier.minRatio) / span));
  const divIdx = Math.min(2, Math.floor(posInTier * 3));
  const divisions = ["I", "II", "III"] as const;
  const division = divisions[divIdx];
  const subProgress = posInTier * 3 - divIdx;

  const nextLabel =
    divIdx < 2 ? `${tier.name} ${divisions[divIdx + 1]}` : `${nextTier.name} I`;

  const overallScore = (tierIdx + posInTier) / TIERS.length;

  return {
    tier: tier.id,
    label: `${tier.name} ${division}`,
    division,
    color: tier.color,
    glow: tier.glow,
    score: Math.max(0.05, Math.min(1, overallScore)),
    nextProgress: Math.max(0.04, Math.min(1, subProgress)),
    nextLabel,
    e1RmLb,
  };
}

export function getExerciseRank(
  exercise: ExerciseDef,
  best1RmLb: number,
  bodyweightLb: number,
): RankInfo {
  if (!best1RmLb || bodyweightLb <= 0) {
    return rankFromNormalizedRatio(0, 0);
  }
  const targetLb = Math.max(10, bodyweightLb * exercise.standardRatio);
  const normalized = best1RmLb / targetLb;
  return rankFromNormalizedRatio(normalized, best1RmLb);
}

export function getMuscleRanks(
  exercises: ExerciseDef[],
  best1RmLb: Record<string, number>,
  bodyweightLb: number,
): Record<MuscleGroupId, RankInfo> {
  const buckets = new Map<MuscleGroupId, number[]>();
  for (const m of ALL_MUSCLES) buckets.set(m, []);

  for (const ex of exercises) {
    const best = best1RmLb[ex.id] ?? 0;
    if (best <= 0) continue;
    const targetLb = Math.max(10, bodyweightLb * ex.standardRatio);
    const norm = best / targetLb;

    for (const m of ex.primaryMuscles) {
      buckets.get(m)?.push(norm);
    }
    for (const m of ex.secondaryMuscles) {
      buckets.get(m)?.push(norm * 0.92);
    }
  }

  const out = {} as Record<MuscleGroupId, RankInfo>;
  for (const m of ALL_MUSCLES) {
    const list = buckets.get(m) ?? [];
    if (list.length === 0) {
      out[m] = rankFromNormalizedRatio(0);
    } else {
      // Take top 2 lifts for each muscle so specialization shines fairly
      list.sort((a, b) => b - a);
      const top = list.slice(0, 2);
      const avg = top.reduce((s, v) => s + v, 0) / top.length;
      out[m] = rankFromNormalizedRatio(avg);
    }
  }
  return out;
}

export function getOverallRank(
  muscleRanks: Record<MuscleGroupId, RankInfo>,
): RankInfo {
  const ranked = ALL_MUSCLES.map((m) => muscleRanks[m]).filter(
    (r) => r.tier !== "unranked",
  );
  if (ranked.length === 0) {
    return rankFromNormalizedRatio(0);
  }
  const avgScore = ranked.reduce((s, r) => s + r.score, 0) / ranked.length;
  // Map overall score 0..1 back into approximate normalized ratio space
  const approxNorm = 0.35 + avgScore * (1.88 - 0.35);
  return rankFromNormalizedRatio(approxNorm);
}
