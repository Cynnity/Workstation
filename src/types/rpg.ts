/** One round of the focus timer, or one time studying flashcards. */
export interface PracticeSession {
  /** Built from when the timer ends, or made when studying starts */
  id: string;
  kind: "focus" | "cards";
  /** YYYY-MM-DD */
  date: string;
  /** Minutes, or how many cards */
  amount: number;
}

/** Focus time and studying per day, in `data/practice.json`. */
export interface PracticeState {
  version: 1;
  updatedAt: number;
  sessions: PracticeSession[];
  /** What was studied before this file existed has been added */
  filled?: boolean;
}

export type SkillId = "strength" | "mind" | "discipline" | "wealth" | "explorer";

/**
 * Choices and rewards, in `data/rpg.json`. XP isn't in here: it's worked out
 * from the records of the other sections every time (see lib/rpg).
 */
export interface RpgState {
  version: 1;
  updatedAt: number;
  /** Hides the section, the widget and the news */
  off?: boolean;
  /** Id of the title you picked */
  title?: string;
  /** The highest level reached, so none is ever lost */
  level?: number;
  skills?: Partial<Record<SkillId, number>>;
  /** Quests whose reward was taken */
  claimed: { id: string; at: number }[];
  badges: { id: string; on: string }[];
}
