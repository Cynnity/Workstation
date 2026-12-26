import type { FocusModeConfig } from "../types/workstation";

export const DEFAULT_FOCUS_MODES: FocusModeConfig[] = [
  {
    id: "default",
    label: "Default",
    description: "Balanced view across all modules and live feeds",
    accent: "#d99b43",
    accentSoft: "rgba(217, 155, 67, 0.16)",
    visibleTabs: ["homescreen", "today", "planner", "budget", "workouts", "journal", "japan"],
    layout: [
      { id: "def-budget", type: "budget-snapshot", size: "2x1" },
      { id: "def-timer", type: "focus-timer", size: "1x1" },
      { id: "def-weather", type: "weather", size: "1x1" },
      { id: "def-streak", type: "streak-heatmap", size: "2x1" },
      { id: "def-spotify", type: "spotify", size: "2x1" },
      { id: "def-anime", type: "anime", size: "2x2" },
      { id: "def-planner", type: "planner-queue", size: "2x1" },
      { id: "def-workout", type: "workout-streak", size: "1x1" },
      { id: "def-journal", type: "journal-prompt", size: "1x1" },
    ],
  },
  {
    id: "school",
    label: "School",
    description: "Distraction-free coursework, timer & quick capture",
    accent: "#5fa8c9",
    accentSoft: "rgba(95, 168, 201, 0.16)",
    visibleTabs: ["homescreen", "today", "planner", "journal"],
    layout: [
      { id: "sch-planner", type: "planner-queue", size: "2x2" },
      { id: "sch-timer", type: "focus-timer", size: "1x1" },
      { id: "sch-weather", type: "weather", size: "1x1" },
      { id: "sch-streak", type: "streak-heatmap", size: "2x1" },
      { id: "sch-capture", type: "quick-capture", size: "2x1" },
      { id: "sch-journal", type: "journal-prompt", size: "2x1" },
    ],
  },
  {
    id: "chill",
    label: "Chill",
    description: "Off-hours dashboard for anime, music & winding down",
    accent: "#a98fd1",
    accentSoft: "rgba(169, 143, 209, 0.16)",
    visibleTabs: ["homescreen", "today", "workouts", "journal", "japan"],
    layout: [
      { id: "chl-anime", type: "anime", size: "2x2" },
      { id: "chl-spotify", type: "spotify", size: "2x1" },
      { id: "chl-weather", type: "weather", size: "1x1" },
      { id: "chl-workout", type: "workout-streak", size: "1x1" },
      { id: "chl-journal", type: "journal-prompt", size: "2x1" },
      { id: "chl-streak", type: "streak-heatmap", size: "2x1" },
    ],
  },
];

export function cloneFocusModes(): FocusModeConfig[] {
  return DEFAULT_FOCUS_MODES.map((mode) => ({
    ...mode,
    visibleTabs: [...mode.visibleTabs],
    layout: mode.layout.map((widget) => ({ ...widget })),
  }));
}
