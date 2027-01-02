import { cloneFocusModes } from "../config/focusModes";
import { WIDGET_CATALOG } from "../config/widgets";
import type { ActivityEntry, FocusModeConfig, WidgetInstance, WidgetType } from "../types/workstation";

/** Home layouts and visible tabs, in `data/layouts.json`. */
export interface LayoutsState {
  version: 1;
  updatedAt: number;
  /** Which additions to the built-in layouts this file already has */
  seedVersion: number;
  modes: FocusModeConfig[];
}

/**
 * Activity per day, in `data/activity.json`. Every device keeps its own count,
 * so two devices used on the same day add up instead of overwriting each other.
 */
export interface ActivityState {
  version: 1;
  updatedAt: number;
  days: Record<string, Record<string, number>>;
}

export const LAYOUT_SEED_VERSION = 13;

/** Widgets each built-in layout gained in version 6 */
const ADDED_IN_6: Record<string, WidgetType[]> = {
  default: ["habits", "countdowns", "cards"],
  school: ["habits"],
  chill: ["countdowns", "cards"],
};
/** Built-in layouts that start with the links widget since version 7 */
const LINKS_IN_7 = ["default", "school"];
/** Built-in layouts that got the games widget in version 8 */
const GAMES_IN_8 = ["default", "chill"];
/** Built-in layouts that got the Flashcards section and widget in version 9 */
const FLASHCARDS_IN_9 = ["default", "school"];
/** Built-in layouts that got the Life RPG widget in version 11. The section is in all of them. */
const RPG_IN_11 = ["default", "school"];
/** Built-in layouts that got the Notebooks section in version 12 */
const NOTEBOOKS_IN_12 = ["default", "school"];
const MODE_ORDER = ["default", "school", "chill"];

export function createLayouts(): LayoutsState {
  // A fixed time, so a device that never changed its layout has nothing newer
  return {
    version: 1,
    updatedAt: 0,
    seedVersion: LAYOUT_SEED_VERSION,
    modes: cloneFocusModes(),
  };
}

export function createActivity(): ActivityState {
  return { version: 1, updatedAt: 0, days: {} };
}

/** Brings Focus Modes saved by an older version up to date with newer tabs. */
export function upgradeModes(
  modes: FocusModeConfig[],
  from: number,
): FocusModeConfig[] {
  if (from >= LAYOUT_SEED_VERSION) return modes;
  return modes.map((mode) => {
    // Steps already applied stay out, or a removed widget would come back
    const before =
      from >= 3 || mode.layout.some((w) => w.type === "streak-heatmap")
        ? mode.layout
        : [
            ...mode.layout,
            {
              id: `${mode.id}-streak`,
              type: "streak-heatmap" as const,
              size: "2x1" as const,
            },
          ];
    const linksFirst =
      from < 7 && LINKS_IN_7.includes(mode.id) && !before.some((w) => w.type === "links")
        ? [{ id: `${mode.id}-links`, type: "links" as const, size: "2x1" as const }]
        : [];
    // Every built-in layout starts with what's coming up since version 13
    const upcomingFirst =
      from < 13 && MODE_ORDER.includes(mode.id) && !before.some((w) => w.type === "upcoming")
        ? [{ id: `${mode.id}-upcoming`, type: "upcoming" as const, size: "2x1" as const }]
        : [];
    const added = [
      ...(from < 6 ? (ADDED_IN_6[mode.id] ?? []) : []),
      ...(from < 8 && GAMES_IN_8.includes(mode.id) ? (["games"] as const) : []),
      ...(from < 9 && FLASHCARDS_IN_9.includes(mode.id) ? (["flashcards"] as const) : []),
      ...(from < 11 && RPG_IN_11.includes(mode.id) ? (["rpg"] as const) : []),
    ]
      .filter((type) => !before.some((w) => w.type === type))
      .map(
        (type): WidgetInstance => ({
          // The same id on every device, so syncing doesn't add it twice
          id: `${mode.id}-${type}`,
          type,
          size: WIDGET_CATALOG[type].defaultSize,
        }),
      );
    const everything = mode.id === "default" || mode.id === "chill";
    const tabs = [...mode.visibleTabs];
    if (from < 3 && everything && !tabs.includes("japan")) tabs.push("japan");
    if (from < 5 && everything && !tabs.includes("cards")) tabs.push("cards");
    if (from < 5 && !tabs.includes("today")) tabs.splice(tabs.indexOf("homescreen") + 1, 0, "today");
    if (from < 8 && everything && !tabs.includes("games")) tabs.push("games");
    if (from < 9 && FLASHCARDS_IN_9.includes(mode.id) && !tabs.includes("flashcards")) tabs.push("flashcards");
    if (from < 10 && everything && !tabs.includes("shelf")) tabs.push("shelf");
    if (from < 11 && MODE_ORDER.includes(mode.id) && !tabs.includes("rpg")) tabs.push("rpg");
    if (from < 12 && NOTEBOOKS_IN_12.includes(mode.id) && !tabs.includes("notebooks")) tabs.push("notebooks");
    if (from < 7 && !tabs.includes("hub")) {
      tabs.splice(tabs.indexOf(tabs.includes("today") ? "today" : "homescreen") + 1, 0, "hub");
    }
    return {
      ...mode,
      layout: [...upcomingFirst, ...linksFirst, ...before, ...added],
      visibleTabs: tabs,
    };
  });
}

export function sortModes(modes: FocusModeConfig[]): FocusModeConfig[] {
  const rank = (id: string) => {
    const index = MODE_ORDER.indexOf(id);
    return index === -1 ? MODE_ORDER.length : index;
  };
  return [...modes].sort((a, b) => rank(a.id) - rank(b.id));
}

export function layoutsFromLegacy(
  modes: FocusModeConfig[],
  seedVersion: number,
): LayoutsState {
  const fresh = createLayouts();
  const upgraded = sortModes(upgradeModes(modes, seedVersion));
  if (upgraded.length === 0) return fresh;
  const untouched = JSON.stringify(upgraded) === JSON.stringify(fresh.modes);
  return untouched ? fresh : { ...fresh, updatedAt: Date.now(), modes: upgraded };
}

export function activityFromLegacy(
  rows: ActivityEntry[],
  deviceId: string,
): ActivityState {
  return {
    ...createActivity(),
    updatedAt: Date.now(),
    days: Object.fromEntries(
      rows.filter((r) => r.count > 0).map((r) => [r.date, { [deviceId]: r.count }]),
    ),
  };
}

export function addActivity(
  state: ActivityState,
  deviceId: string,
  date: string,
  amount: number,
): ActivityState {
  const day = state.days[date] ?? {};
  return {
    ...state,
    days: {
      ...state.days,
      [date]: { ...day, [deviceId]: (day[deviceId] ?? 0) + amount },
    },
  };
}

export function totalActivity(state: ActivityState): Record<string, number> {
  return Object.fromEntries(
    Object.entries(state.days).map(([date, devices]) => [
      date,
      Object.values(devices).reduce((sum, n) => sum + n, 0),
    ]),
  );
}
