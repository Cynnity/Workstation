import type { AccentPreset, WidgetDefinition, WidgetType } from "../types/workstation";

export const ACCENT_PRESETS: AccentPreset[] = [
  { id: "auto", label: "Auto", hex: null },
  { id: "amber", label: "Amber", hex: "#d99b43" },
  { id: "cyan", label: "Slate Cyan", hex: "#5fa8c9" },
  { id: "emerald", label: "Emerald", hex: "#62b587" },
  { id: "terracotta", label: "Terracotta", hex: "#d4735a" },
  { id: "iris", label: "Iris", hex: "#a98fd1" },
  { id: "rose", label: "Dusty Rose", hex: "#d47c9b" },
  { id: "crimson", label: "Crimson", hex: "#e2686f" },
  { id: "coral", label: "Coral", hex: "#ee9068" },
  { id: "lime", label: "Lime", hex: "#a5bd5a" },
  { id: "teal", label: "Teal", hex: "#4fb9ad" },
  { id: "sky", label: "Sky", hex: "#7aa2f0" },
  { id: "graphite", label: "Graphite", hex: "#b3b3ae" },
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
    description: "Your pinned playlists, and what's playing right now.",
    defaultSize: "2x1",
    allowedSizes: ["1x1", "2x1", "2x2"],
  },
  anime: {
    type: "anime",
    title: "Anime",
    category: "Live Feed",
    description: "Countdowns for shows you follow, plus what airs next.",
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
  games: {
    type: "games",
    title: "Games",
    category: "Live Feed",
    description: "Your Deadlock rank and last matches, or what you’re playing.",
    defaultSize: "2x1",
    allowedSizes: ["1x1", "2x1"],
  },
  links: {
    type: "links",
    title: "My links",
    category: "Utility",
    description: "The sites you open every day, one tap away.",
    defaultSize: "2x1",
    allowedSizes: ["1x1", "2x1", "2x2"],
  },
  habits: {
    type: "habits",
    title: "Habits",
    category: "Retention",
    description: "Tick off today's habits and keep your streaks going.",
    defaultSize: "2x1",
    allowedSizes: ["2x1", "2x2"],
  },
  countdowns: {
    type: "countdowns",
    title: "Countdowns",
    category: "Utility",
    description: "Days left until trips, birthdays and releases.",
    defaultSize: "1x1",
    allowedSizes: ["1x1", "2x1"],
  },
  cards: {
    type: "cards",
    title: "Card collection",
    category: "Cross-Tab",
    description: "What your cards are worth, and this week's price moves.",
    defaultSize: "1x1",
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
