export type ModuleCollection = "planner" | "workouts" | "journal";
export type WorkspaceViewMode = "calendar" | "gallery" | "table";
export type TableScope = "week" | "month" | "list";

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
