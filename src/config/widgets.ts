import type { AccentPreset, WidgetDefinition, WidgetType } from "../types/workstation";

export const ACCENT_PRESETS: AccentPreset[] = [
  { id: "auto", label: "Auto", hex: null, soft: null },
  { id: "amber", label: "Amber", hex: "#d99b43", soft: "rgba(217, 155, 67, 0.16)" },
  { id: "cyan", label: "Slate Cyan", hex: "#5fa8c9", soft: "rgba(95, 168, 201, 0.16)" },
  { id: "emerald", label: "Emerald", hex: "#62b587", soft: "rgba(98, 181, 135, 0.16)" },
  { id: "terracotta", label: "Terracotta", hex: "#d4735a", soft: "rgba(212, 115, 90, 0.16)" },
  { id: "iris", label: "Iris", hex: "#a98fd1", soft: "rgba(169, 143, 209, 0.16)" },
  { id: "rose", label: "Dusty Rose", hex: "#d47c9b", soft: "rgba(212, 124, 155, 0.16)" },
  { id: "crimson", label: "Crimson", hex: "#e2686f", soft: "rgba(226, 104, 111, 0.16)" },
  { id: "coral", label: "Coral", hex: "#ee9068", soft: "rgba(238, 144, 104, 0.16)" },
  { id: "lime", label: "Lime", hex: "#a5bd5a", soft: "rgba(165, 189, 90, 0.16)" },
  { id: "teal", label: "Teal", hex: "#4fb9ad", soft: "rgba(79, 185, 173, 0.16)" },
  { id: "sky", label: "Sky", hex: "#7aa2f0", soft: "rgba(122, 162, 240, 0.16)" },
  { id: "graphite", label: "Graphite", hex: "#b3b3ae", soft: "rgba(179, 179, 174, 0.16)" },
];

export const DAILY_PROMPTS = [
  "What felt effortless today, and what deserves less friction tomorrow?",
  "Name one small win from the last 24 hours worth keeping momentum on.",
  "If you could finish only one meaningful thing before midnight, what is it?",
  "What are you delaying right now simply because the first step feels fuzzy?",
  "Which habit gave you the most energy this week?",
  "Write one sentence you'll be glad to read a month from now.",
  "What noise can you mute for the next two hours?",
];

export function getTodayDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getTodayPrompt(date = new Date()): string {
  const dayOfYear = Math.floor(
    (date.getTime() - new Date(date.getFullYear(), 0, 0).getTime()) /
      86_400_000,
  );
  return DAILY_PROMPTS[dayOfYear % DAILY_PROMPTS.length];
}

export const WIDGET_CATALOG: Record<WidgetType, WidgetDefinition> = {
  "focus-timer": {
    type: "focus-timer",
    title: "Focus Timer",
    category: "Focus",
    description: "Interactive Pomodoro timer with floating cross-tab mini-pill.",
    defaultSize: "1x1",
    allowedSizes: ["1x1", "2x1"],
  },
  "streak-heatmap": {
    type: "streak-heatmap",
    title: "Streak & Activity",
    category: "Retention",
    description: "Daily check-in streak counter with a 10-week contribution grid.",
    defaultSize: "2x1",
    allowedSizes: ["1x1", "2x1"],
  },
  weather: {
    type: "weather",
    title: "Weather",
    category: "Live Feed",
    description: "Local conditions and hourly arc powered by Open-Meteo.",
    defaultSize: "1x1",
    allowedSizes: ["1x1", "2x1"],
  },
  spotify: {
    type: "spotify",
    title: "Spotify",
    category: "Live Feed",
    description: "OAuth PKCE playback card & auto-hiding global mini-pill.",
    defaultSize: "2x1",
    allowedSizes: ["1x1", "2x1", "2x2"],
  },
  anime: {
    type: "anime",
    title: "Upcoming Anime",
    category: "Live Feed",
    description: "Next airing episodes pulled via AniList GraphQL API.",
    defaultSize: "2x2",
    allowedSizes: ["2x1", "2x2"],
  },
  "budget-snapshot": {
    type: "budget-snapshot",
    title: "Safe to Spend",
    category: "Cross-Tab",
    description: "Monthly remaining cash & daily pace from Budget.",
    defaultSize: "2x1",
    allowedSizes: ["1x1", "2x1"],
  },
  "planner-queue": {
    type: "planner-queue",
    title: "Today's Agenda",
    category: "Cross-Tab",
    description: "Upcoming deadlines and time blocks from Planner.",
    defaultSize: "2x1",
    allowedSizes: ["1x1", "2x1", "2x2"],
  },
  "workout-streak": {
    type: "workout-streak",
    title: "Training Split",
    category: "Cross-Tab",
    description: "Next scheduled lift and weekly consistency ring.",
    defaultSize: "1x1",
    allowedSizes: ["1x1", "2x1"],
  },
  "journal-prompt": {
    type: "journal-prompt",
    title: "Daily Reflection",
    category: "Cross-Tab",
    description: "Rotating daily prompt saved straight to local IndexedDB.",
    defaultSize: "2x1",
    allowedSizes: ["1x1", "2x1"],
  },
  "quick-capture": {
    type: "quick-capture",
    title: "Quick Capture",
    category: "Utility",
    description: "Scratchpad inbox queued for local Markdown sync.",
    defaultSize: "2x1",
    allowedSizes: ["1x1", "2x1"],
  },
};

export const WIDGET_LIST: WidgetDefinition[] = Object.values(WIDGET_CATALOG);
