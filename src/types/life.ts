/** Something to do again and again, in `data/habits.json`. */
export interface Habit {
  id: string;
  name: string;
  /** Weekdays it's planned for, Sunday is 0 */
  weekdays: number[];
  /** Days it was done; a map, so two devices never overwrite each other */
  done: Record<string, true>;
  createdAt: number;
}

export interface HabitsState {
  version: 1;
  updatedAt: number;
  habits: Habit[];
}

/** A date to look forward to, in `data/countdowns.json`. */
export interface Countdown {
  id: string;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  /** Birthdays and anniversaries come back every year */
  yearly: boolean;
}

export interface CountdownsState {
  version: 1;
  updatedAt: number;
  items: Countdown[];
}

/** From 1, a bad day, to 5, a great one */
export type Mood = 1 | 2 | 3 | 4 | 5;

export interface MoodDay {
  /** The day itself, YYYY-MM-DD, so two devices can't both add one */
  id: string;
  mood: Mood;
}

/** How each day was, in `data/moods.json`. */
export interface MoodsState {
  version: 1;
  updatedAt: number;
  days: MoodDay[];
}
