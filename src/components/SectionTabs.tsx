import type { ComponentType, ReactNode } from "react";
import { motion } from "motion/react";

export interface SectionTab<T extends string> {
  id: T;
  label: string;
  icon: ComponentType<{ className?: string }>;
  /** Shown after the label, such as a count */
  badge?: ReactNode;
}

/** The pill switcher at the top of a section, e.g. Day | Plan | Packing | Budget. */
export function SectionTabs<T extends string>({
  label,
  tabs,
  value,
  onChange,
}: {
  /** Says what it switches. Also has to be unique among the switchers on screen */
  label: string;
  tabs: readonly SectionTab<T>[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex items-center gap-0.5 rounded-full border border-line/[0.08] bg-sidebar p-1"
    >
      {tabs.map(({ id, label: text, icon: Icon, badge }) => {
        const active = id === value;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(id)}
            className={`relative inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] pointer-coarse:py-2 font-medium transition-colors ${
              active ? "text-ink" : "text-ink-soft hover:text-ink"
            }`}
          >
            {active && (
              <motion.span
                layoutId={`section-tabs-${label}`}
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-full border border-line/[0.1] bg-line/[0.08]"
              />
            )}
            {/* Five or more only fit across a phone without their icons */}
            <Icon className={`relative z-10 h-3.5 w-3.5 ${tabs.length > 4 ? "max-sm:hidden" : ""}`} />
            <span className="relative z-10">{text}</span>
            {badge && <span className="relative z-10 inline-flex items-center">{badge}</span>}
          </button>
        );
      })}
    </div>
  );
}
