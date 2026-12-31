import { useId } from "react";
import { motion } from "motion/react";
import type { FocusModeConfig, FocusModeId } from "../types/workstation";

interface FocusModeSwitcherProps {
  modes: FocusModeConfig[];
  activeModeId: FocusModeId;
  onSelect: (modeId: FocusModeId) => void;
}

const SPRING = {
  type: "spring" as const,
  stiffness: 420,
  damping: 32,
};

export function FocusModeSwitcher({
  modes,
  activeModeId,
  onSelect,
}: FocusModeSwitcherProps) {
  const id = useId(); // it can be on the page twice: in the header, and on Home for phones
  return (
    <div
      role="group"
      aria-label="Focus Modes"
      className="inline-flex items-center gap-1 rounded-full border border-line/[0.08] p-1"
      style={{ backgroundColor: "var(--bg-sidebar)" }}
    >
      {modes.map((mode) => {
        const isActive = mode.id === activeModeId;

        return (
          <button
            key={mode.id}
            type="button"
            aria-pressed={isActive}
            onClick={() => onSelect(mode.id)}
            title={mode.description}
            className={`relative inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[12px] pointer-coarse:py-2 font-medium transition-colors ${
              isActive
                ? "text-ink"
                : "text-ink-soft hover:text-ink"
            }`}
          >
            {isActive && (
              <motion.span
                layoutId={`focus-mode-${id}`}
                transition={SPRING}
                className="absolute inset-0 rounded-full border border-line/[0.1] bg-raised"
                style={{
                  boxShadow: "inset 0 1px 0 rgb(var(--line-rgb) / 0.06)",
                }}
              />
            )}
            <span
              className="relative z-10 h-2 w-2 rounded-full transition-transform duration-200"
              style={{
                backgroundColor: mode.accent,
                opacity: isActive ? 1 : 0.65,
                transform: isActive ? "scale(1.1)" : "scale(1)",
              }}
            />
            <span className="relative z-10">{mode.label}</span>
          </button>
        );
      })}
    </div>
  );
}
