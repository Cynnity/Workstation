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
          className="fixed bottom-18 left-4 z-40 overflow-hidden rounded-full border border-[#d4735a]/40 bg-[#1b1b1b]/95 shadow-[0_14px_38px_rgba(0,0,0,0.6)] backdrop-blur-md md:bottom-5 md:left-auto md:right-5"
        >
          <div className="flex items-center gap-2.5 px-3 py-2">
            <button
              type="button"
              onClick={onOpenWorkouts}
              title={`Resume ${name}`}
              className="flex items-center gap-2 text-left"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#d4735a]/20">
                <Dumbbell className="h-3.5 w-3.5 text-[#d4735a]" />
              </span>
              <span className="max-w-[92px] truncate text-[11px] font-medium text-[#ececea]">
                {name}
              </span>
              <span className="font-mono text-[12px] font-semibold text-[#d4735a]">
                {formatDurationClock(elapsedSeconds)}
              </span>
            </button>

            {restSecondsLeft > 0 && (
              <>
                <div className="h-4 w-px bg-white/[0.1]" />
                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-amber-300">
                  <Timer className="h-3 w-3" />
                  {formatDurationClock(restSecondsLeft)}
                </span>
              </>
            )}

            <button
              type="button"
              onClick={onTogglePause}
              aria-label={running ? "Pause workout timer" : "Resume workout timer"}
              className="flex h-6 w-6 items-center justify-center rounded-full bg-white/[0.08] text-[#ececea] hover:bg-white/[0.16]"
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
