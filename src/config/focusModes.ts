import { TAB_ORDER } from "./tabs";
import type { FocusModeConfig } from "../types/workstation";

export const DEFAULT_FOCUS_MODES: FocusModeConfig[] = [
  {
    id: "default",
    label: "Default",
    description: "A bit of everything",
    accent: "#d99b43",
    visibleTabs: [...TAB_ORDER],
    layout: [
      { id: "default-upcoming", type: "upcoming", size: "2x1" },
      { id: "default-links", type: "links", size: "2x1" },
      { id: "def-budget", type: "budget-snapshot", size: "2x1" },
      { id: "def-timer", type: "focus-timer", size: "1x1" },
      { id: "def-weather", type: "weather", size: "1x1" },
      { id: "def-streak", type: "streak-heatmap", size: "2x1" },
      { id: "def-spotify", type: "spotify", size: "2x1" },
      { id: "def-anime", type: "anime", size: "2x2" },
      { id: "def-planner", type: "planner-queue", size: "2x1" },
      { id: "def-workout", type: "workout-streak", size: "1x1" },
      { id: "def-journal", type: "journal-prompt", size: "1x1" },
      { id: "default-habits", type: "habits", size: "2x1" },
      { id: "default-countdowns", type: "countdowns", size: "1x1" },
      { id: "default-cards", type: "cards", size: "1x1" },
      { id: "default-games", type: "games", size: "2x1" },
      { id: "default-flashcards", type: "flashcards", size: "1x1" },
      { id: "default-rpg", type: "rpg", size: "2x1" },
    ],
  },
  {
    id: "school",
    label: "School",
    description: "Classes, tasks, notes and a timer",
    accent: "#5fa8c9",
    visibleTabs: ["homescreen", "today", "hub", "planner", "journal", "flashcards", "notebooks", "rpg"],
    layout: [
      { id: "school-upcoming", type: "upcoming", size: "2x1" },
      { id: "school-links", type: "links", size: "2x1" },
      { id: "sch-planner", type: "planner-queue", size: "2x2" },
      { id: "sch-timer", type: "focus-timer", size: "1x1" },
      { id: "sch-weather", type: "weather", size: "1x1" },
      { id: "sch-streak", type: "streak-heatmap", size: "2x1" },
      { id: "sch-capture", type: "quick-capture", size: "2x1" },
      { id: "sch-journal", type: "journal-prompt", size: "2x1" },
      { id: "school-habits", type: "habits", size: "2x1" },
      { id: "school-flashcards", type: "flashcards", size: "1x1" },
      { id: "school-rpg", type: "rpg", size: "2x1" },
    ],
  },
  {
    id: "chill",
    label: "Chill",
    description: "Anime, music and winding down",
    accent: "#a98fd1",
    visibleTabs: ["homescreen", "today", "hub", "workouts", "journal", "japan", "cards", "shelf", "games", "rpg"],
    layout: [
      { id: "chill-upcoming", type: "upcoming", size: "2x1" },
      { id: "chl-anime", type: "anime", size: "2x2" },
      { id: "chl-spotify", type: "spotify", size: "2x1" },
      { id: "chl-weather", type: "weather", size: "1x1" },
      { id: "chl-workout", type: "workout-streak", size: "1x1" },
      { id: "chl-journal", type: "journal-prompt", size: "2x1" },
      { id: "chl-streak", type: "streak-heatmap", size: "2x1" },
      { id: "chill-countdowns", type: "countdowns", size: "1x1" },
      { id: "chill-cards", type: "cards", size: "1x1" },
      { id: "chill-games", type: "games", size: "2x1" },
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
