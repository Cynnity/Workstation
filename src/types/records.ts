export type ModuleCollection = "planner" | "workouts" | "journal";
export type WorkspaceViewMode = "calendar" | "gallery" | "table";
export type TableScope = "week" | "month" | "list";

export type RepeatRule = "daily" | "weekdays" | "weekly" | "monthly";

export interface WorkspaceItem {
  id: string;
  collection: ModuleCollection;
  title: string;
  /** Local ISO date YYYY-MM-DD */
  date: string;
  status: string;
  tag: string;
  /** Optional concise metric (e.g. "60 min · 4×8", "Mood: Focused", "Due 5 PM") */
  metric: string;
  /** Short card preview text synced from note excerpt */
  excerpt: string;
  /** Linked Markdown page stored in pages/<pageId>.md */
  pageId: string;
  /** Local "HH:MM" */
  time?: string;
  /** The exact moment it's due, for deadlines set in another time zone. Date and time follow from it. */
  dueAt?: number;
  /** Minutes before `time` to remind; no reminder when missing */
  remindBefore?: number;
  repeat?: RepeatRule;
  /** Day of the month a monthly task belongs to, e.g. 31 */
  repeatDay?: number;
  /** Id of the first task in a repeating series */
  seriesId?: string;
  /** The task that was added when this one was finished */
  nextId?: string;
  updatedAt: number;
}

export interface ModuleSchema {
  collection: ModuleCollection;
  label: string;
  singular: string;
  fileName: string;
  statuses: string[];
  tags: string[];
  metricPlaceholder: string;
  defaultStatus: string;
  defaultView: WorkspaceViewMode;
  statusColors: Record<string, string>;
}
