import type { ReactNode } from "react";
import { motion } from "motion/react";

/** Everything below a section's banner: the way it appears and the space between its parts. */
export function SectionPage({ children }: { children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-4"
    >
      {children}
    </motion.div>
  );
}
