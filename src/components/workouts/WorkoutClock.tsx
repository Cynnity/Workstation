import { useTicking } from "@/hooks/useTicking";
import { formatDurationClock } from "@/hooks/useWorkoutTracker";
import { elapsedAt, secondsUntil } from "@/lib/clock";
import type { ActiveWorkoutSession } from "@/types/workouts";

/** The running time of a workout. Only this text redraws every second. */
export function WorkoutClock({ session }: { session: ActiveWorkoutSession }) {
  useTicking(session.runningSince !== null);
  return <>{formatDurationClock(elapsedAt(session))}</>;
}

/** Seconds of rest left; redraws its component until the rest is over. */
export function useRestLeft(restEndsAt: number | null): number {
  const left = secondsUntil(restEndsAt);
  useTicking(left > 0);
  return left;
}
