import { describe, expect, it } from "vitest";
import type { WorkspaceItem } from "@/types/records";
import type { JapanTripState } from "@/types/trip";
import { askText, hideSecrets, LEFT_OUT, sectionsOf, type AskSources, type Part } from "./askClaude";
import { createStarterBudgetState, getMonthMetrics } from "./budget";
import { emptyShifts, makeRule } from "./shifts";

const TODAY = "2030-01-09"; // a Wednesday
const NOW = new Date("2030-01-09T10:02:00").getTime();
const task = (id: string, rest: Partial<WorkspaceItem> = {}): WorkspaceItem => ({
  id,
  collection: "planner",
  title: id,
  date: TODAY,
  status: "To Do",
  tag: "Personal",
  metric: "",
  excerpt: "",
  pageId: id,
  updatedAt: 0,
  ...rest,
});
const trip: JapanTripState = {
  version: 1,
  tripName: "Made-up trip",
  totalBudgetUsd: 3000,
  jpyPerUsd: 150,
  updatedAt: 0,
  days: [
    {
      id: "d1",
      dayNumber: 1,
      date: "2030-02-01",
      city: "Osaka",
      color: "#fff",
      stops: [
        { id: "s1", time: "09:30", title: "Castle", category: "Sightseeing", costJpy: 600, lat: 0, lng: 0, notes: "pay with SECRETNOTE", visited: false },
        { id: "s2", time: "", title: "Check in with QX7T9Z", category: "Hotel", costJpy: 0, lat: 0, lng: 0, visited: true },
      ],
    },
  ],
  expenses: [{ id: "e1", date: "2030-01-02", title: "Hotel deposit", category: "Hotel", amountJpy: 15000, createdAt: 0 }],
  bookings: [
    { id: "b1", type: "Flight", title: "Flight out", confirmation: "QX7T9Z", date: "2030-01-31", time: "12:00", seat: "31K", tickets: ["pic"], url: "https://tickets.example/abc?token=zzz", notes: "BOOKINGNOTE" },
    { id: "b2", type: "Train", title: "Bullet train", confirmation: "", date: "2030-02-03", time: "", pending: true },
  ],
};
const sources = (rest: Partial<AskSources> = {}): AskSources => ({
  now: NOW,
  tasks: [],
  journal: [],
  journalNotes: {},
  shifts: emptyShifts(),
  workouts: { unit: "lb", history: [], best1RmLb: {}, customExercises: [] },
  habits: [],
  trip: { ...trip, days: [], bookings: [], expenses: [] },
  classes: [],
  folders: [],
  sets: [],
  budget: { metrics: getMonthMetrics({ ...createStarterBudgetState(), expenses: [], recurringBills: [] }, "2030-01"), bills: [] },
  wifi: [],
  ...rest,
});
const ALL: Part[] = ["tasks", "shifts", "workouts", "habits", "trip", "classes", "budget", "journal"];
const text = (from: AskSources, parts = ALL, folders: string[] = [], question = "") => askText({ question, parts, folders }, from);

describe("keeping secrets out", () => {
  const all = sources({
    trip,
    tasks: [task("Show QX7T-9Z at the desk"), task("Log in at https://site.example/?key=abc123"), task("Wifi is sunny-day-42")],
    journal: [task("j1", { title: "Packing", date: "2030-01-08" })],
    journalNotes: { j1: "Code is qx7t9z, seat 31K. ![ticket](data:image/png;base64,AAAA) www.example.com/me" },
    wifi: [{ password: "sunny-day-42" }],
  });

  it("never shares codes, seats, tickets, links, notes of bookings or Wi-Fi passwords", () => {
    const out = text(all);
    for (const secret of [/qx7t-?9z/i, /31K/, /tickets\.example/, /token/, /BOOKINGNOTE/, /SECRETNOTE/, /sunny-day/, /abc123/, /base64/, /example\.com/]) {
      expect(out).not.toMatch(secret);
    }
    expect(out).toContain("Flight out");
    expect(out).toContain(`Show ${LEFT_OUT} at the desk`);
  });

  it("finds a code inside a longer confirmation, however it's written", () => {
    const hide = hideSecrets({ bookings: [{ confirmation: "Ref 1234-5678 / PIN 4821" }], wifi: [] });
    expect(hide("a 12345678 b 1234 5678 c 4821 d")).toBe(`a ${LEFT_OUT} b ${LEFT_OUT} c ${LEFT_OUT} d`);
  });

  it("takes out a seat that is only a number where it says seat, and keeps dates", () => {
    const hide = hideSecrets({ bookings: [{ confirmation: "", seat: "12" }, { confirmation: "", seat: "Car 5, seat 7E" }], wifi: [] });
    expect(hide("Jan 12, seat 12, car 5, row 7E, 12 cards")).toBe(`Jan 12, ${LEFT_OUT}, car 5, row ${LEFT_OUT}, 12 cards`);
  });

  it("leaves ordinary words, dates and amounts alone", () => {
    const hide = hideSecrets({ bookings: [{ confirmation: "Booked for 2030, ask at desk" }, { confirmation: "4821" }], wifi: [{ password: "" }, { password: "cat" }] });
    const plain = "Booked the desk for Jan 9, 2030. Cats cost $148.21 and 14821 yen";
    expect(hide(plain)).toBe(plain);
  });
});

it("only shares what is ticked", () => {
  const from = sources({ trip, tasks: [task("Call the bank")], journal: [task("j", { title: "Diary" })] });
  const out = text(from, ["tasks"]);
  expect(out).toContain("Call the bank");
  expect(out).not.toMatch(/Diary|Castle|Budget/);
  expect(text(from, [])).toBe("");
  expect(text(from, [], [], "What is a mole?")).toBe("What is a mole?");
});

it("puts the question first, and says what day it is", () => {
  const out = text(sources({ tasks: [task("Call the bank")] }), ["tasks"], [], "  Plan my week  ");
  expect(out.startsWith("Plan my week\n\n")).toBe(true);
  expect(out).toContain("Wednesday, January 9, 2030");
});

it("lists open tasks for two weeks, with due dates and plans", () => {
  const out = text(
    sources({
      classes: [{ id: "c", name: "Biology", days: [1], start: "10:00", end: "11:00" }],
      tasks: [
        task("Essay", { id: "canvas-1", date: "2030-01-11", time: "23:59", plannedAt: "2030-01-09T17:30", minutes: 60, tag: "School", metric: "BIO-1: Biology" }),
        task("Gym", { time: "18:00" }),
        task("Old bill", { date: "2030-01-02" }),
        task("Finished", { status: "Done" }),
        task("Far away", { date: "2030-01-24" }),
        task("Far but planned", { date: "2030-02-24", plannedAt: "2030-01-10T09:00" }),
      ],
    }),
    ["tasks"],
  );
  expect(out).toContain("- Essay (Biology): due Fri, Jan 11, 11:59 PM, planned Wed, Jan 9, 5:30 PM for 1 h");
  expect(out).toContain("- Gym: Wed, Jan 9, 6:00 PM");
  expect(out).toMatch(/Overdue:\n- Old bill: Wed, Jan 2/);
  expect(out).toContain("Far but planned");
  expect(out).not.toMatch(/Finished|Far away/);
});

it("shares shift hours but never pay", () => {
  const shifts = {
    ...emptyShifts(),
    rules: [makeRule("r", "2030-01-01", { weekday: 5, repeat: "weekly", start: "13:00", end: "17:30", breakMin: 30 })],
    rates: [{ id: "p", from: "2030-01-01", hourly: 98.76 }],
    paychecks: [{ id: "pay-2030-01-01", takeHome: 543.21 }],
  };
  const out = text(sources({ shifts }), ["shifts"]);
  expect(out).toContain("- Fri, Jan 11: 1:00 PM to 5:30 PM, 30 min break");
  expect(out).toContain("- Fri, Jan 18");
  expect(out).not.toContain("Jan 25");
  expect(out).toContain("8 h");
  expect(out).not.toMatch(/98|543|\$/);
});

it("shares workouts of four weeks and the records", () => {
  const workout = (date: string) => ({
    id: date,
    name: `Push ${date}`,
    date,
    durationSeconds: 3120,
    totalVolume: 1,
    unit: "lb" as const,
    setsCompleted: 2,
    prCount: 0,
    musclesWorked: {},
    finishedAt: 0,
    exercises: [
      {
        id: "x",
        exerciseId: "mine",
        sets: [
          { id: "1", weight: 135, reps: 8, completed: true },
          { id: "2", weight: 135, reps: 6, completed: true },
          { id: "3", weight: 200, reps: 1, completed: false },
        ],
      },
    ],
  });
  const mine = { id: "mine", name: "My press", equipment: "Machine" as const, primaryMuscles: [], secondaryMuscles: [], standardRatio: 1 };
  const out = text(
    sources({ workouts: { unit: "lb", customExercises: [mine], best1RmLb: { mine: 171.3, gone: 20 }, history: [workout("2030-01-08"), workout("2029-12-12")] } }),
    ["workouts"],
  );
  expect(out).toContain("- Tue, Jan 8, Push 2030-01-08 (52 min): My press 135 lb x 8, 6");
  expect(out).toContain("- My press: 171 lb");
  expect(out).not.toMatch(/2029-12-12|200|gone/);
});

it("shares how habits went in two weeks", () => {
  const habit = { id: "h", name: "Read", weekdays: [1, 3], done: { "2030-01-07": true as const, "2030-01-02": true as const }, createdAt: 0 };
  // Mondays and Wednesdays from Dec 27 to today, which isn't over yet
  expect(text(sources({ habits: [habit] }), ["habits"])).toContain("- Read (Mon, Wed): 2 of 3 days done");
});

it("shares the trip without prices, unless the budget is ticked too", () => {
  const out = text(sources({ trip }), ["trip"]);
  expect(out).toMatch(/Day 1, Fri, Feb 1, Osaka:\n- 9:30 AM: Castle\n/);
  expect(out).toContain("- Flight: Flight out, Thu, Jan 31, 12:00 PM");
  expect(out).toMatch(/Not booked yet:\n- Train: Bullet train, Sun, Feb 3/);
  expect(out).not.toMatch(/¥|\$|600|deposit/);
  const withCosts = text(sources({ trip }), ["trip", "budget"]);
  expect(withCosts).toContain("Castle, about ¥600");
  expect(withCosts).toContain("Hotel deposit");
  expect(text(sources({ trip }), ["budget"])).not.toMatch(/Castle|deposit/);
});

it("shares class times, and only the flashcards you pick", () => {
  const from = sources({
    classes: [{ id: "c", name: "Biology", days: [5, 1], start: "10:00", end: "11:15", place: "Room 4", url: "https://meet.example/room" }],
    folders: [{ id: "f1", name: "Bio cards", classId: "c" }, { id: "f2", name: "Other" }],
    sets: [
      { id: "s1", title: "Cells", folderId: "f1", createdAt: 0, cards: [{ id: "k", term: "cell", definition: "unit\nof life" }, { id: "p", term: "", definition: "", picture: "x" }] },
      { id: "s2", title: "Secret set", folderId: "f2", createdAt: 0, cards: [{ id: "k2", term: "a", definition: "b" }] },
    ],
  });
  expect(text(from, ["classes"])).toContain("- Biology: Mon, Fri, 10:00 AM to 11:15 AM, Room 4");
  expect(text(from, ["classes"])).not.toContain("cell");
  const out = text(from, ["classes"], ["f1"]);
  expect(out).toContain("Flashcards, Cells:\n- cell: unit of life");
  expect(out).not.toMatch(/Secret set|meet\.example|\n- : /);
});

it("shares this month's money", () => {
  const state = {
    ...createStarterBudgetState(),
    defaultIncome: 2000,
    monthlyIncomeByMonth: {},
    categories: [{ id: "food", name: "Food", limit: 300, color: "#fff" }],
    recurringBills: [
      { id: "b", name: "Phone", amount: 40, dueDay: 12, categoryId: "food", active: true },
      { id: "x", name: "Old gym", amount: 30, dueDay: 1, categoryId: "food", active: false },
    ],
    expenses: [{ id: "e", monthKey: "2030-01" as const, amount: 25.5, merchant: "Market", categoryId: "food", date: "2030-01-05", createdAt: 0, note: "NOTE" }],
  };
  const out = text(sources({ budget: { metrics: getMonthMetrics(state, "2030-01"), bills: state.recurringBills } }), ["budget"]);
  expect(out).toContain("Income: $2,000");
  expect(out).toMatch(/- Phone: \$40(\.00)?, due on the 12th/);
  expect(out).toMatch(/- Food: \$25\.50 of \$300/);
  expect(out).toContain("- Sat, Jan 5: Market, $25.50 (Food)");
  expect(out).not.toMatch(/Old gym|NOTE/);
});

it("shares two weeks of journal entries in full", () => {
  const journal = [
    task("new", { title: "Good day", date: "2030-01-08", metric: "Calm", excerpt: "short" }),
    task("plain", { title: "Short one", date: "2030-01-07", excerpt: "only this" }),
    task("old", { title: "Long ago", date: "2029-12-20" }),
  ];
  const out = text(sources({ journal, journalNotes: { new: "The whole\n\nentry" } }), ["journal"]);
  expect(out).toContain("Tue, Jan 8, Good day (Calm):\nThe whole\n\nentry");
  expect(out).toContain("only this");
  expect(out).not.toContain("Long ago");
});

it("knows which parts have nothing to share", () => {
  const filled = sectionsOf(sources({ tasks: [task("Call")] }), []);
  expect(filled.tasks).not.toBe("");
  expect([filled.shifts, filled.workouts, filled.habits, filled.trip, filled.classes, filled.journal]).toEqual(["", "", "", "", "", ""]);
});
