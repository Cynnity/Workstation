import type { DayHours } from "@/hooks/useDayHours";
import { isDeadline, LENGTHS } from "@/lib/dayPlan";
import { dayInText, formatClock, formatDay } from "@/lib/when";
import type { HubClass } from "@/types/hub";
import type { WorkspaceItem } from "@/types/records";
import type { ShiftsState } from "@/types/shifts";

/** Opens the Day view instead of a task, see `openRequest` of the planner */
export const DAY_VIEW = "day-view";

/** Every length to pick from, with the one it has now. */
export const lengthOptions = (minutes: number) => [...new Set([...LENGTHS, minutes])].sort((a, b) => a - b);

export const dueText = (item: WorkspaceItem, today: string) =>
  isDeadline(item) ? `Due ${dayInText(item.date, today)}${item.time ? `, ${formatClock(item.time)}` : ""}` : formatDay(item.date, today);

/** What the Day view needs from other sections */
export interface DayContext {
  classes: HubClass[];
  shifts: ShiftsState;
  dayHours: DayHours;
  /** Starts the timer, and opens the flashcards of the class */
  onStudy: (minutes: number, course?: HubClass) => void;
  onWorkout: () => void;
}

export interface Change {
  item: WorkspaceItem;
  patch: Partial<WorkspaceItem>;
}
