import {
  BookOpen,
  Brain,
  CalendarDays,
  Compass,
  Dumbbell,
  GalleryVerticalEnd,
  Gamepad2,
  LayoutGrid,
  Library,
  MapPin,
  NotebookPen,
  Sun,
  Swords,
  Wallet,
} from "lucide-react";
import type { TabDefinition, TabId } from "../types/workstation";

/** Everything about a tab except its page, which is in App.tsx. The sidebar shows them in this order. */
export const TABS: Record<TabId, TabDefinition> = {
  homescreen: {
    id: "homescreen",
    label: "Homescreen",
    shortLabel: "Home",
    icon: LayoutGrid,
    subtitle: "Everything you need, at a glance",
    accent: "#d99b43",
    bannerStyle:
      "radial-gradient(ellipse 90% 80% at 18% 20%, rgba(217, 155, 67, 0.34), transparent 62%), radial-gradient(ellipse 70% 90% at 84% 12%, rgba(120, 74, 38, 0.38), transparent 65%), linear-gradient(135deg, #251b12 0%, #1d1713 42%, #181412 72%, #141414 100%)",
    bannerTexture: "grid",
  },
  today: {
    id: "today",
    label: "Today",
    icon: Sun,
    subtitle: "Tasks, money, training & what's next",
    accent: "#e59a6f",
    bannerStyle:
      "radial-gradient(ellipse 88% 78% at 20% 22%, rgba(229, 154, 111, 0.34), transparent 62%), radial-gradient(ellipse 72% 88% at 84% 16%, rgba(118, 62, 74, 0.42), transparent 65%), linear-gradient(135deg, #271a15 0%, #1e1716 46%, #171414 76%, #141414 100%)",
    bannerTexture: "dots",
  },
  hub: {
    id: "hub",
    label: "My Hub",
    shortLabel: "Hub",
    icon: Compass,
    subtitle: "Your links, college and wish list",
    accent: "#5bb5ad",
    bannerStyle:
      "radial-gradient(ellipse 86% 78% at 20% 20%, rgba(91, 181, 173, 0.30), transparent 62%), radial-gradient(ellipse 72% 86% at 84% 16%, rgba(38, 78, 84, 0.42), transparent 65%), linear-gradient(135deg, #132322 0%, #151d1d 46%, #141717 76%, #141414 100%)",
    bannerTexture: "dots",
  },
  planner: {
    id: "planner",
    label: "Planner",
    shortLabel: "Plan",
    icon: CalendarDays,
    subtitle: "Your tasks and calendar",
    accent: "#5fa8c9",
    bannerStyle:
      "radial-gradient(ellipse 85% 75% at 22% 18%, rgba(95, 168, 201, 0.32), transparent 62%), radial-gradient(ellipse 75% 85% at 82% 22%, rgba(44, 72, 98, 0.42), transparent 64%), linear-gradient(135deg, #132028 0%, #151c22 48%, #14171a 78%, #141414 100%)",
    bannerTexture: "dots",
  },
  budget: {
    id: "budget",
    label: "Budget",
    icon: Wallet,
    subtitle: "What’s safe to spend, and where it went",
    accent: "#62b587",
    bannerStyle:
      "radial-gradient(ellipse 85% 78% at 20% 18%, rgba(98, 181, 135, 0.28), transparent 62%), radial-gradient(ellipse 70% 85% at 85% 18%, rgba(40, 82, 62, 0.40), transparent 66%), linear-gradient(135deg, #13211a 0%, #151c19 46%, #141715 76%, #141414 100%)",
    bannerTexture: "lines",
  },
  workouts: {
    id: "workouts",
    label: "Workouts",
    shortLabel: "Gym",
    icon: Dumbbell,
    subtitle: "Your workouts, records and rank",
    accent: "#d4735a",
    bannerStyle:
      "radial-gradient(ellipse 85% 78% at 16% 24%, rgba(212, 115, 90, 0.30), transparent 62%), radial-gradient(ellipse 72% 88% at 86% 18%, rgba(102, 46, 42, 0.38), transparent 65%), linear-gradient(135deg, #251715 0%, #1c1514 48%, #161414 78%, #141414 100%)",
    bannerTexture: "grid",
  },
  journal: {
    id: "journal",
    label: "Journal",
    icon: BookOpen,
    subtitle: "Notes, ideas and how your days went",
    accent: "#a98fd1",
    bannerStyle:
      "radial-gradient(ellipse 88% 76% at 22% 16%, rgba(169, 143, 209, 0.30), transparent 62%), radial-gradient(ellipse 72% 86% at 82% 20%, rgba(72, 52, 102, 0.40), transparent 65%), linear-gradient(135deg, #1c1724 0%, #18151d 48%, #151417 78%, #141414 100%)",
    bannerTexture: "dots",
  },
  flashcards: {
    id: "flashcards",
    label: "Flashcards",
    shortLabel: "Study",
    icon: Brain,
    subtitle: "Learn it once, remember it for the exam",
    accent: "#d6b04c",
    bannerStyle:
      "radial-gradient(ellipse 86% 78% at 18% 20%, rgba(214, 176, 76, 0.30), transparent 62%), radial-gradient(ellipse 72% 86% at 84% 16%, rgba(96, 80, 30, 0.42), transparent 65%), linear-gradient(135deg, #242013 0%, #1d1b14 46%, #171614 76%, #141414 100%)",
    bannerTexture: "lines",
  },
  notebooks: {
    id: "notebooks",
    label: "Notebooks",
    shortLabel: "Notes",
    icon: NotebookPen,
    subtitle: "Notes, sketches and PDFs for every class",
    accent: "#6fb7a8",
    bannerStyle:
      "radial-gradient(ellipse 86% 78% at 18% 20%, rgba(111, 183, 168, 0.30), transparent 62%), radial-gradient(ellipse 72% 86% at 84% 16%, rgba(40, 84, 76, 0.42), transparent 65%), linear-gradient(135deg, #15211f 0%, #151b1a 46%, #151616 76%, #141414 100%)",
    bannerTexture: "lines",
  },
  japan: {
    id: "japan",
    label: "Trips",
    shortLabel: "Trips",
    icon: MapPin,
    subtitle: "Day plan, map, shopping, packing and budget",
    accent: "#e07a8f",
    bannerStyle:
      "radial-gradient(ellipse 85% 78% at 18% 18%, rgba(224, 122, 143, 0.34), transparent 62%), radial-gradient(ellipse 72% 85% at 85% 18%, rgba(128, 44, 62, 0.42), transparent 66%), linear-gradient(135deg, #27151a 0%, #1e1417 48%, #161415 78%, #141414 100%)",
    bannerTexture: "lines",
  },
  cards: {
    id: "cards",
    label: "Cards",
    icon: GalleryVerticalEnd,
    subtitle: "Your collection, with daily prices",
    accent: "#8f9be0",
    bannerStyle:
      "radial-gradient(ellipse 85% 78% at 18% 20%, rgba(143, 155, 224, 0.32), transparent 62%), radial-gradient(ellipse 72% 85% at 85% 18%, rgba(56, 60, 122, 0.42), transparent 66%), linear-gradient(135deg, #181a28 0%, #16171f 48%, #141518 78%, #141414 100%)",
    bannerTexture: "grid",
  },
  shelf: {
    id: "shelf",
    label: "Shelf",
    icon: Library,
    subtitle: "Your manga and merch, and what’s missing",
    accent: "#a9bd6a",
    bannerStyle:
      "radial-gradient(ellipse 86% 78% at 18% 20%, rgba(169, 189, 106, 0.30), transparent 62%), radial-gradient(ellipse 72% 86% at 84% 16%, rgba(66, 84, 40, 0.42), transparent 65%), linear-gradient(135deg, #1e2315 0%, #1a1c15 46%, #161714 76%, #141414 100%)",
    bannerTexture: "grid",
  },
  games: {
    id: "games",
    label: "Games",
    icon: Gamepad2,
    subtitle: "Your rank, matches and game library",
    accent: "#c98bd6",
    bannerStyle:
      "radial-gradient(ellipse 86% 78% at 18% 20%, rgba(201, 139, 214, 0.32), transparent 62%), radial-gradient(ellipse 72% 86% at 84% 16%, rgba(92, 48, 112, 0.42), transparent 65%), linear-gradient(135deg, #241827 0%, #1c161e 46%, #161417 76%, #141414 100%)",
    bannerTexture: "lines",
  },
  rpg: {
    id: "rpg",
    label: "Life RPG",
    shortLabel: "RPG",
    icon: Swords,
    subtitle: "Your level, quests and badges",
    accent: "#9d90ee",
    bannerStyle:
      "radial-gradient(ellipse 86% 78% at 18% 20%, rgba(157, 144, 238, 0.32), transparent 62%), radial-gradient(ellipse 72% 86% at 84% 16%, rgba(66, 52, 122, 0.44), transparent 65%), linear-gradient(135deg, #1c1930 0%, #191822 46%, #161518 76%, #141414 100%)",
    bannerTexture: "dots",
  },
};

export const TAB_ORDER = Object.keys(TABS) as TabId[];

/** The bottom bar has room for five; the first of these that the Focus Mode shows get them. */
export const BOTTOM_BAR_ORDER: TabId[] = [
  ...new Set<TabId>(["homescreen", "today", "hub", "budget", "workouts", "japan", ...TAB_ORDER]),
];
