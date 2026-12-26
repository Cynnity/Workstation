import { AnimatePresence, motion } from "motion/react";
import { Pause, Play, RotateCcw, Timer } from "lucide-react";

interface FloatingTimerPillProps {
  visible: boolean;
  formatted: string;
  running: boolean;
  progress: number;
  onToggle: () => void;
  onReset: () => void;
  onFocusHome: () => void;
}

export function FloatingTimerPill({
  visible,
  formatted,
  running,
  progress,
  onToggle,
  onReset,
  onFocusHome,
}: FloatingTimerPillProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 18, scale: 0.94 }}
          transition={{ type: "spring", stiffness: 420, damping: 30 }}
          className="fixed right-5 bottom-5 z-40 overflow-hidden rounded-full border border-white/[0.12] bg-[#1b1b1b]/92 shadow-[0_14px_38px_rgba(0,0,0,0.55)] backdrop-blur-md"
        >
          <div className="flex items-center gap-2.5 px-3 py-2">
            <button
              type="button"
              onClick={onFocusHome}
              title="Jump to Homescreen"
              className="flex items-center gap-2 text-left"
            >
              <span
                className="flex h-6 w-6 items-center justify-center rounded-full"
                style={{ backgroundColor: "var(--ws-accent-soft)" }}
              >
                <Timer
                  className="h-3.5 w-3.5"
                  style={{ color: "var(--ws-accent)" }}
                />
              </span>
              <span className="font-mono text-[13px] font-semibold tracking-tight text-[#ececea]">
                {formatted}
              </span>
            </button>

            <div className="h-4 w-px bg-white/[0.1]" />

            <button
              type="button"
              onClick={onToggle}
              aria-label={running ? "Pause timer" : "Resume timer"}
              className="flex h-6 w-6 items-center justify-center rounded-full bg-white/[0.06] text-[#ececea] transition-colors hover:bg-white/[0.14]"
            >
              {running ? (
                <Pause className="h-3 w-3" />
              ) : (
                <Play className="h-3 w-3 translate-x-[0.5px]" />
              )}
            </button>
            <button
              type="button"
              onClick={onReset}
              aria-label="Reset timer"
              className="flex h-6 w-6 items-center justify-center rounded-full text-[#a1a19e] transition-colors hover:bg-white/[0.08] hover:text-[#ececea]"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
          <div className="h-[2px] w-full bg-white/[0.06]">
            <div
              className="h-full transition-all duration-500"
              style={{
                width: `${Math.round(progress * 100)}%`,
                backgroundColor: "var(--ws-accent)",
              }}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
