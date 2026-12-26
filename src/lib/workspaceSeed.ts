import { getTodayDateKey } from "@/config/widgets";
import type {
  ModuleCollection,
  ModuleSchema,
  WorkspaceItem,
} from "@/types/records";

export const MODULE_SCHEMAS: Record<ModuleCollection, ModuleSchema> = {
  planner: {
    collection: "planner",
    label: "Planner",
    singular: "Task",
    fileName: "planner.json",
    statuses: ["To Do", "In Progress", "Done"],
    tags: ["School", "Personal", "Work", "Travel"],
    metricPlaceholder: "e.g. Due 5 PM · 45m",
    defaultStatus: "To Do",
    defaultView: "table",
    statusColors: {
      "To Do": "#a1a19e",
      "In Progress": "#5fa8c9",
      Done: "#62b587",
    },
  },
  workouts: {
    collection: "workouts",
    label: "Workouts",
    singular: "Session",
    fileName: "workouts.json",
    statuses: ["Planned", "Completed", "Rest"],
    tags: ["Push", "Pull", "Legs", "Cardio", "Mobility"],
    metricPlaceholder: "e.g. 55 min · 16 sets",
    defaultStatus: "Planned",
    defaultView: "calendar",
    statusColors: {
      Planned: "#d4735a",
      Completed: "#62b587",
      Rest: "#a1a19e",
    },
  },
  journal: {
    collection: "journal",
    label: "Journal",
    singular: "Entry",
    fileName: "journal.json",
    statuses: ["Draft", "Logged", "Favorite"],
    tags: ["Daily", "Reflection", "Travel", "Ideas"],
    metricPlaceholder: "e.g. Mood: Calm",
    defaultStatus: "Logged",
    defaultView: "gallery",
    statusColors: {
      Draft: "#a1a19e",
      Logged: "#a98fd1",
      Favorite: "#d99b43",
    },
  },
};

function offsetDateKey(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return getTodayDateKey(d);
}

export function getStarterRecords(collection: ModuleCollection): {
  items: WorkspaceItem[];
  notes: Record<string, string>;
} {
  const now = Date.now();

  if (collection === "planner") {
    const items: WorkspaceItem[] = [
      {
        id: "plan-1",
        collection: "planner",
        title: "Review travel packing & currency checklist",
        date: offsetDateKey(0),
        status: "In Progress",
        tag: "Travel",
        metric: "Today · 30m",
        excerpt: "Passport, offline maps, charger, and exchange rates refreshed.",
        pageId: "plan-1",
        updatedAt: now - 3_600_000,
      },
      {
        id: "plan-2",
        collection: "planner",
        title: "Finish sprint notes & Phase 4 sync spec",
        date: offsetDateKey(1),
        status: "To Do",
        tag: "Work",
        metric: "Tomorrow · 1h",
        excerpt: "Outline Dropbox OAuth 2.0 PKCE token refresh flow.",
        pageId: "plan-2",
        updatedAt: now - 7_200_000,
      },
      {
        id: "plan-3",
        collection: "planner",
        title: "Grocery run & meal prep",
        date: offsetDateKey(-1),
        status: "Done",
        tag: "Personal",
        metric: "45m",
        excerpt: "Picked up produce, oats, and espresso beans.",
        pageId: "plan-3",
        updatedAt: now - 86_400_000,
      },
      {
        id: "plan-4",
        collection: "planner",
        title: "Book museum entry tickets",
        date: offsetDateKey(4),
        status: "To Do",
        tag: "Travel",
        metric: "Morning slot",
        excerpt: "Check student or early-entry discount before checkout.",
        pageId: "plan-4",
        updatedAt: now - 10_000_000,
      },
    ];
    const notes: Record<string, string> = {
      "plan-1":
        "<h2>Travel Prep</h2><ul data-type=\"taskList\"><li data-type=\"taskItem\" data-checked=\"true\"><p>Refresh currency rates before flight</p></li><li data-type=\"taskItem\" data-checked=\"false\"><p>Download offline maps</p></li><li data-type=\"taskItem\" data-checked=\"false\"><p>Pack USB-C power bank</p></li></ul>",
      "plan-2":
        "<h2>Phase 4 Storage Notes</h2><p>Switch seamlessly between <code>Tauri Rust FS</code> and <code>IndexedDB + Dropbox API</code> using the same <code>pages/&lt;id&gt;.md</code> + <code>data/*.json</code> structure.</p>",
      "plan-3": "<p>All stocked for the week. Budget updated in the Budget tab.</p>",
      "plan-4": "<p>Aim for the 9:30 AM entry window to beat the afternoon crowd.</p>",
    };
    return { items, notes };
  }

  if (collection === "workouts") {
    const items: WorkspaceItem[] = [
      {
        id: "wo-1",
        collection: "workouts",
        title: "Push Day — Chest & Shoulders",
        date: offsetDateKey(0),
        status: "Planned",
        tag: "Push",
        metric: "55 min · 16 sets",
        excerpt: "Incline DB press, overhead press, lateral raises, triceps.",
        pageId: "wo-1",
        updatedAt: now - 3_600_000,
      },
      {
        id: "wo-2",
        collection: "workouts",
        title: "Pull Day — Back & Biceps",
        date: offsetDateKey(-2),
        status: "Completed",
        tag: "Pull",
        metric: "60 min · 15 sets",
        excerpt: "Weighted pull-ups felt strong; added 5 lb on rows.",
        pageId: "wo-2",
        updatedAt: now - 86_400_000 * 2,
      },
      {
        id: "wo-3",
        collection: "workouts",
        title: "Lower Body — Squat Focus",
        date: offsetDateKey(-4),
        status: "Completed",
        tag: "Legs",
        metric: "65 min · 14 sets",
        excerpt: "Back squats 4x6, RDLs, walking lunges, calves.",
        pageId: "wo-3",
        updatedAt: now - 86_400_000 * 4,
      },
      {
        id: "wo-4",
        collection: "workouts",
        title: "Zone 2 Run & Stretch",
        date: offsetDateKey(2),
        status: "Planned",
        tag: "Cardio",
        metric: "35 min · Easy",
        excerpt: "Keep heart rate steady and hit hip flexor mobility after.",
        pageId: "wo-4",
        updatedAt: now - 10_000_000,
      },
    ];
    const notes: Record<string, string> = {
      "wo-1":
        "<h2>Session Plan</h2><ul data-type=\"taskList\"><li data-type=\"taskItem\" data-checked=\"false\"><p>Incline Dumbbell Press — 4×8</p></li><li data-type=\"taskItem\" data-checked=\"false\"><p>Overhead Press — 4×6</p></li><li data-type=\"taskItem\" data-checked=\"false\"><p>Cable Lateral Raises — 4×15</p></li><li data-type=\"taskItem\" data-checked=\"false\"><p>Triceps Rope Pushdowns — 4×12</p></li></ul>",
      "wo-2": "<p>Solid grip strength throughout. Keep 90s rest between weighted pull-up sets.</p>",
      "wo-3": "<p>Depth felt consistent. Increase squat working weight slightly next cycle.</p>",
      "wo-4": "<p>Easy conversational pace around the park loop + 10m stretching.</p>",
    };
    return { items, notes };
  }

  // journal
  const items: WorkspaceItem[] = [
    {
      id: "jrn-1",
      collection: "journal",
      title: "Setting up the matte-dark workstation",
      date: offsetDateKey(0),
      status: "Favorite",
      tag: "Daily",
      metric: "Mood: Focused",
      excerpt: "Everything feels quieter and faster when every tab lives in one local-first shell.",
      pageId: "jrn-1",
      updatedAt: now - 1_800_000,
    },
    {
      id: "jrn-2",
      collection: "journal",
      title: "Trip ideas & quiet coffee spots",
      date: offsetDateKey(-2),
      status: "Logged",
      tag: "Travel",
      metric: "Mood: Curious",
      excerpt: "Keep mornings open for walking before opening any laptop tabs.",
      pageId: "jrn-2",
      updatedAt: now - 86_400_000 * 2,
    },
    {
      id: "jrn-3",
      collection: "journal",
      title: "Weekly reset thoughts",
      date: offsetDateKey(-5),
      status: "Logged",
      tag: "Reflection",
      metric: "Mood: Calm",
      excerpt: "Smaller daily systems beat ambitious one-off overhauls every single time.",
      pageId: "jrn-3",
      updatedAt: now - 86_400_000 * 5,
    },
  ];
  const notes: Record<string, string> = {
    "jrn-1":
      "<h2>Today</h2><p>Built out the Homescreen Bento Grid, Budget safe-to-spend tracking, and the TipTap note drawer. Having a <strong>local-first</strong> canvas with no popups or clutter makes planning genuinely enjoyable.</p><blockquote><p>Keep tools calm so thinking stays loud.</p></blockquote>",
    "jrn-2":
      "<p>Note to self: use the quick currency converter right from the top bar when grabbing coffee or transit passes abroad.</p>",
    "jrn-3":
      "<p>Three wins from the week:</p><ul data-type=\"taskList\"><li data-type=\"taskItem\" data-checked=\"true\"><p>Consistent workouts</p></li><li data-type=\"taskItem\" data-checked=\"true\"><p>Tracked spending daily</p></li><li data-type=\"taskItem\" data-checked=\"true\"><p>Kept desk clear before sleep</p></li></ul>",
  };
  return { items, notes };
}
