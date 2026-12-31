import type { ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";

/** Something running in the background, floating above the page until it's done. */
export function FloatingPill({
  visible,
  label,
  className = "rounded-full border-line/[0.12]",
  children,
}: {
  visible: boolean;
  label: string;
  /** Shape, width and border color */
  className?: string;
  children: ReactNode;
}) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.section
          aria-label={label}
          initial={{ opacity: 0, y: 18, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 18, scale: 0.94 }}
          transition={{ type: "spring", stiffness: 420, damping: 30 }}
          className={`overflow-hidden border bg-popover/92 shadow-[0_14px_38px_rgb(0_0_0/calc(0.55*var(--shadow-k)))] backdrop-blur-md ${className}`}
        >
          {children}
        </motion.section>
      )}
    </AnimatePresence>
  );
}
