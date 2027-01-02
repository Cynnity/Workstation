export interface Flashcard {
  id: string;
  /** What you're asked, such as a word */
  term: string;
  /** What it means */
  definition: string;
  /** Saved as its own file (see lib/flashcards) */
  picture?: string;
}

export interface Exam {
  /** YYYY-MM-DD. A task's own date wins while that task exists. */
  date: string;
  /** The Canvas or Planner task it was made from */
  taskId?: string;
  /** The day it was set up. Cards studied before then are gone over again. */
  from: string;
}

export interface FlashcardSet {
  id: string;
  title: string;
  folderId?: string;
  cards: Flashcard[];
  /** Languages to read aloud in, such as "es-ES". Worked out from the text when missing. */
  termLang?: string;
  definitionLang?: string;
  /** Kept out of the daily review */
  reviewOff?: boolean;
  exam?: Exam;
  createdAt: number;
}

export interface FlashcardFolder {
  id: string;
  name: string;
  /** A class in My Hub */
  classId?: string;
}

/** Sets and folders, in `data/flashcards.json`. */
export interface FlashcardsState {
  version: 1;
  updatedAt: number;
  folders: FlashcardFolder[];
  sets: FlashcardSet[];
}

/**
 * When a card comes back. A list and not an object, so that a sync takes all of
 * it from one device instead of mixing two reviews.
 */
export type Schedule = [
  /** YYYY-MM-DD */
  due: string,
  /** Days between the last review and the next */
  interval: number,
  /** How much the interval grows each time */
  ease: number,
  lapses: number,
];

/** How far along Learn is with a card */
export type LearnStage = 0 | 1 | 2;

export interface CardProgress {
  /** The card's id */
  id: string;
  updatedAt: number;
  schedule?: Schedule;
  /** The day it was first reviewed, or taken up again for an exam */
  started?: string;
  /** Sorted in Flashcards */
  known?: boolean;
  starred?: boolean;
  learn?: LearnStage;
}

export interface SetProgress {
  /** The set's id */
  id: string;
  updatedAt: number;
  /** Fastest Match: milliseconds, and how many pairs that was with */
  best?: [ms: number, pairs: number];
  /** Show the definition first in Flashcards and Review */
  flipped?: boolean;
  /** Answer with the definition in Learn and Test */
  answerDefinition?: boolean;
}

/** What you know, in `data/flashcard-progress.json`. Apart from the sets, so studying never touches them. */
export interface FlashcardProgressState {
  version: 1;
  updatedAt: number;
  cards: CardProgress[];
  sets: SetProgress[];
  /** New cards a day in Review, over all sets without an exam */
  newPerDay?: number;
}
