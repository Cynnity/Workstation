export type TabId =
  | "homescreen"
  | "today"
  | "planner"
  | "budget"
  | "workouts"
  | "journal"
  | "japan";

export type BuiltInFocusModeId = "default" | "school" | "chill";
export type FocusModeId = BuiltInFocusModeId | (string & {});

export type WidgetSize = "1x1" | "2x1" | "2x2";

export type WidgetType =
  | "anime"
  | "spotify"
  | "focus-timer"
  | "weather"
  | "budget-snapshot"
  | "planner-queue"
  | "workout-streak"
  | "journal-prompt"
  | "quick-capture"
  | "streak-heatmap";

export type GridDensity = "cozy" | "compact";
export type SurfaceStyle = "charcoal" | "obsidian" | "light" | "system";

export type AccentPresetId =
  | "auto"
  | "amber"
  | "cyan"
  | "emerald"
  | "terracotta"
  | "iris"
  | "rose"
  | "crimson"
  | "coral"
  | "lime"
  | "teal"
  | "sky"
  | "graphite";

export interface AccentPreset {
  id: AccentPresetId;
  label: string;
  hex: string | null;
  soft: string | null;
}

export interface WidgetInstance {
  /** Unique instance id so layouts can smoothly animate and persist order */
  id: string;
  type: WidgetType;
  size: WidgetSize;
}

export interface FocusModeConfig {
  id: FocusModeId;
  label: string;
  description: string;
  accent: string;
  accentSoft: string;
  visibleTabs: TabId[];
  layout: WidgetInstance[];
  isCustom?: boolean;
}

export interface TabDefinition {
  id: TabId;
  label: string;
  subtitle: string;
  /** Default CSS accent color (hex) when not overridden by a Focus Mode */
  accent: string;
  /** Soft translucent accent tint for pills/glows */
  accentSoft: string;
  /** Atmospheric CSS background for the cover banner (layered gradients, works 100% offline) */
  bannerStyle: string;
  /** Optional subtle SVG/grid overlay opacity */
  bannerTexture: "grid" | "dots" | "lines" | "none";
}

export interface WorkstationPrefs {
  activeTab: TabId;
  activeFocusMode: FocusModeId;
  sidebarCollapsed: boolean;
  density: GridDensity;
  surface: SurfaceStyle;
  accentPreset: AccentPresetId;
  soundEnabled: boolean;
}

export interface WidgetDefinition {
  type: WidgetType;
  title: string;
  category: "Live Feed" | "Focus" | "Cross-Tab" | "Utility" | "Retention";
  description: string;
  defaultSize: WidgetSize;
  allowedSizes: WidgetSize[];
}

export interface ActivityEntry {
  /** Local ISO date key YYYY-MM-DD */
  date: string;
  count: number;
  updatedAt: number;
}
