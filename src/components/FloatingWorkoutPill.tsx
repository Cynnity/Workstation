import { FloatingPill } from "@/components/FloatingPill";
import { Dumbbell, Pause, Play, Timer } from "lucide-react";
import { useRestLeft, WorkoutClock } from "@/components/workouts/WorkoutClock";
import { formatDurationClock } from "@/hooks/useWorkoutTracker";
import type { ActiveWorkoutSession } from "@/types/workouts";

interface FloatingWorkoutPillProps {
  visible: boolean;
  session: ActiveWorkoutSession | null;
  restEndsAt: number | null;
  onTogglePause: () => void;
  onOpenWorkouts: () => void;
}

export function FloatingWorkoutPill({
  visible,
  session,
  restEndsAt,
  onTogglePause,
  onOpenWorkouts,
}: FloatingWorkoutPillProps) {
  const restSecondsLeft = useRestLeft(restEndsAt);
  const name = session?.name ?? "Workout";
  const running = session?.runningSince != null;
  return (
    <FloatingPill
      visible={visible}
      label="Workout in progress"
      className="rounded-full border-[#d4735a]/40"
    >
      <div className="flex items-center gap-2 px-2.5 py-1.5">
        <button
          type="button"
          onClick={onOpenWorkouts}
          title={`Resume ${name}`}
          className="flex items-center gap-2 text-left"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#d4735a]/20">
            <Dumbbell className="h-3.5 w-3.5 text-[color-mix(in_srgb,#d4735a_var(--tint-ink),var(--tint-toward))]" />
          </span>
          <span className="max-w-[92px] truncate text-[11px] font-medium text-ink">
            {name}
          </span>
          <span className="font-mono text-[12px] font-semibold text-[color-mix(in_srgb,#d4735a_var(--tint-ink),var(--tint-toward))]">
            {session && <WorkoutClock session={session} />}
          </span>
        </button>

        {restSecondsLeft > 0 && (
          <>
            <div className="h-4 w-px bg-line/[0.1]" />
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-warn">
              <Timer className="h-3 w-3" />
              {formatDurationClock(restSecondsLeft)}
            </span>
          </>
        )}

        <button
          type="button"
          onClick={onTogglePause}
          aria-label={running ? "Pause workout timer" : "Resume workout timer"}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-line/[0.08] text-ink hover:bg-line/[0.16]"
        >
          {running ? (
            <Pause className="h-3 w-3" />
          ) : (
            <Play className="h-3 w-3 translate-x-[0.5px]" />
          )}
        </button>
      </div>
    </FloatingPill>
  );
}
