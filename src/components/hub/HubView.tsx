import { motion } from "motion/react";
import type { Hub } from "@/hooks/useHub";
import type { FlashcardFolder } from "@/types/flashcards";
import type { DueItem } from "@/lib/canvasImport";
import type { Idea } from "@/lib/me";
import type { DeadlockPlayer } from "@/types/games";
import type { SavingsGoal } from "@/types/budget";
import type { WorkspaceItem } from "@/types/records";
import { CanvasSection } from "./CanvasSection";
import { ClassesSection } from "./ClassesSection";
import { FinalGrade } from "./FinalGrade";
import { LinksSection } from "./LinksSection";
import { MeSection } from "./MeSection";
import { WifiSection } from "./WifiSection";
import { WishSection } from "./WishSection";

const COLUMN = { shown: { transition: { staggerChildren: 0.05 } } };

/** One list on phones, so the wish list can come after everything for college */
const COLUMN_CLASS = "contents *:min-w-0 lg:block lg:min-w-0 lg:space-y-4";

export function HubView({
  hub,
  tasks,
  goals,
  ideas,
  player,
  onImportDue,
  onOpenTask,
  onSaveFor,
  folders,
  onOpenFlashcards,
  onOpenNotebook,
}: {
  hub: Hub;
  tasks: WorkspaceItem[];
  goals: SavingsGoal[];
  /** Titles to suggest for the podium */
  ideas: Idea[];
  player: DeadlockPlayer | null;
  onImportDue: (due: DueItem[]) => { added: number; changed: number };
  onOpenTask: (id: string) => void;
  onSaveFor: (goal: Omit<SavingsGoal, "id" | "saved">) => void;
  /** Of Flashcards, linked to classes */
  folders: FlashcardFolder[];
  onOpenFlashcards: (folderId: string) => void;
  onOpenNotebook: (classId?: string) => void;
}) {
  return (
    <motion.div
      initial="hidden"
      animate="shown"
      className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start"
    >
      <motion.div variants={COLUMN} className={`${COLUMN_CLASS} lg:col-span-7`}>
        <LinksSection hub={hub} />
        <div className="order-last min-w-0">
          <WishSection hub={hub} goals={goals} onSaveFor={onSaveFor} />
        </div>
      </motion.div>
      <motion.div variants={COLUMN} className={`${COLUMN_CLASS} lg:col-span-5`}>
        <ClassesSection hub={hub} folders={folders} onOpenFlashcards={onOpenFlashcards} onOpenNotebook={onOpenNotebook} />
        <CanvasSection tasks={tasks} onImport={onImportDue} onOpenTask={onOpenTask} />
        <FinalGrade />
        <MeSection hub={hub} ideas={ideas} player={player} />
        <WifiSection hub={hub} />
      </motion.div>
    </motion.div>
  );
}
