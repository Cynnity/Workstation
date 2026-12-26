import { AnimatePresence, motion } from "motion/react";
import { Dumbbell, Pause, Play, Timer } from "lucide-react";
import { formatDurationClock } from "@/hooks/useWorkoutTracker";

interface FloatingWorkoutPillProps {
  visible: boolean;
  name: string;
  elapsedSeconds: number;
  running: boolean;
  restSecondsLeft: number;
  onTogglePause: () => void;
  onOpenWorkouts: () => void;
}

export function FloatingWorkoutPill({
  visible,
  name,
  elapsedSeconds,
  running,
  restSecondsLeft,
  onTogglePause,
  onOpenWorkouts,
}: FloatingWorkoutPillProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 18, scale: 0.94 }}
          transition={{ type: "spring", stiffness: 420, damping: 30 }}
          className="overflow-hidden rounded-full border border-[#d4735a]/40 bg-popover/95 shadow-[0_14px_38px_rgb(0_0_0/calc(0.6*var(--shadow-k)))] backdrop-blur-md"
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
                {formatDurationClock(elapsedSeconds)}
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
        </motion.div>
      )}
    </AnimatePresence>
  );
}
