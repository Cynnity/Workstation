import { motion } from "motion/react";
import type { Games } from "@/hooks/useGames";
import { DeadlockPanel } from "./DeadlockPanel";
import { LibraryPanel } from "./LibraryPanel";

export function GamesView({ games }: { games: Games }) {
  return (
    <motion.div initial="hidden" animate="shown" transition={{ staggerChildren: 0.06 }} className="grid grid-cols-1 gap-4 *:min-w-0">
      <DeadlockPanel games={games} />
      <LibraryPanel games={games} />
    </motion.div>
  );
}
