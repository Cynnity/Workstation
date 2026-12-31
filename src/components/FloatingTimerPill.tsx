import { FloatingPill } from "@/components/FloatingPill";
import { useFocusClock, type FocusTimer } from "@/hooks/useFocusTimer";
import { Pause, Play, RotateCcw, Timer } from "lucide-react";

interface FloatingTimerPillProps {
  visible: boolean;
  timer: FocusTimer;
  onFocusHome: () => void;
}

export function FloatingTimerPill({
  visible,
  timer,
  onFocusHome,
}: FloatingTimerPillProps) {
  const { running, toggle, reset } = timer;
  const { formatted, progress } = useFocusClock(timer);
  return (
    <FloatingPill
      visible={visible}
      label="Focus timer"
    >
      <div className="flex items-center gap-2 px-2.5 py-1.5">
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
          <span className="font-mono text-[13px] font-semibold tracking-tight text-ink">
            {formatted}
          </span>
        </button>

        <div className="h-4 w-px bg-line/[0.1]" />

        <button
          type="button"
          onClick={toggle}
          aria-label={running ? "Pause timer" : "Resume timer"}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-line/[0.06] text-ink transition-colors hover:bg-line/[0.14]"
        >
          {running ? (
            <Pause className="h-3 w-3" />
          ) : (
            <Play className="h-3 w-3 translate-x-[0.5px]" />
          )}
        </button>
        <button
          type="button"
          onClick={reset}
          aria-label="Reset timer"
          className="flex h-8 w-8 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-line/[0.08] hover:text-ink"
        >
          <RotateCcw className="h-3 w-3" />
        </button>
      </div>
      <div className="h-[2px] w-full bg-line/[0.06]">
        <div
          className="h-full transition-all duration-500"
          style={{
            width: `${Math.round(progress * 100)}%`,
            backgroundColor: "var(--ws-accent)",
          }}
        />
      </div>
    </FloatingPill>
  );
}
