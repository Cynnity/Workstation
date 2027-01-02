import { describe, expect, it } from "vitest";
import { createStarterBudgetState } from "./budget";
import { addSession, backfillCards, emptyPractice } from "./practice";
import { announce, chosenTitle, claim, emptyRpg, factsByDay, levelAt, questsFor, readyToClaim, summarizeRpg, xpForLevel, type RpgData } from "./rpg";
import type { WorkspaceItem } from "@/types/records";
import type { TripState } from "@/types/trip";
import type { CompletedWorkout } from "@/types/workouts";

// A Wednesday
const TODAY = "2027-03-10";

const workout = (id: string, date: string, sets = 10, prCount = 0) =>
  ({ id, name: "Sample", date, setsCompleted: sets, prCount, durationSeconds: 3000 }) as CompletedWorkout;
const task = (id: string, date: string, status = "Done") => ({ id, date, status, title: id }) as WorkspaceItem;
const habit = (id: string, days: string[], weekdays = [0, 1, 2, 3, 4, 5, 6]) => ({
  id, name: id, weekdays, createdAt: 1, done: Object.fromEntries(days.map((d) => [d, true as const])),
});
const trip = (date: string, visited: number, total = visited) =>
  ({
    version: 1, tripName: "Sample trip", totalBudgetUsd: 100, jpyPerUsd: 150, expenses: [], updatedAt: 1,
    days: [{ id: "d1", dayNumber: 1, date, city: "Sample", color: "#fff", stops: Array.from({ length: total }, (_, i) => ({ id: `s${i}`, visited: i < visited })) }],
  }) as unknown as TripState;

const data = (over: Partial<RpgData> = {}): RpgData => ({
  workouts: [], sessions: [], habits: [], tasks: [], trips: [], hasCards: false,
  budget: { ...createStarterBudgetState(), expenses: [], goals: [], defaultIncome: 0, monthlyIncomeByMonth: {} },
  ...over,
});
const skill = (d: RpgData, id: string, state = emptyRpg()) => summarizeRpg(d, state, TODAY).skills.find((s) => s.id === id)!;

describe("levels", () => {
  it("start at 1 and each takes a little more", () => {
    expect(levelAt(0)).toEqual({ level: 1, into: 0, need: 100 });
    expect(levelAt(99).level).toBe(1);
    expect(levelAt(100)).toEqual({ level: 2, into: 0, need: 125 });
    expect(levelAt(230)).toEqual({ level: 3, into: 5, need: 150 });
    for (const level of [1, 2, 7, 40]) expect(levelAt(xpForLevel(level)).level).toBe(level);
  });
});

describe("XP", () => {
  it("is worked out from what's already there", () => {
    expect(skill(data({ workouts: [workout("w", "2026-05-01", 10, 2)] }), "strength").xp).toBe(50 + 30 + 20);
    expect(skill(data({ tasks: [task("t", "2027-03-01"), task("open", "2027-03-01", "To Do")] }), "discipline").xp).toBe(15);
    expect(skill(data({ trips: [trip("2027-02-01", 2, 5)] }), "explorer").xp).toBe(40 + 30);
  });

  it("has a limit for each day", () => {
    const many = Array.from({ length: 40 }, (_, i) => task(`t${i}`, "2027-03-09"));
    expect(skill(data({ tasks: many }), "discipline").xp).toBe(100);
    const later = many.map((t, i) => ({ ...t, date: `2027-04-${String((i % 28) + 1).padStart(2, "0")}` }));
    // Tasks planned for later count as today's
    expect(skill(data({ tasks: later }), "discipline").xp).toBe(100);
  });

  it("doesn't count days that haven't come yet", () => {
    expect(skill(data({ trips: [trip("2027-03-11", 4)], habits: [habit("h", ["2027-03-12"])] }), "explorer").xp).toBe(0);
    expect(skill(data({ habits: [habit("h", ["2027-03-12"])] }), "discipline").xp).toBe(0);
  });

  it("counts savings and finished months within budget", () => {
    const budget = {
      ...createStarterBudgetState(), defaultIncome: 1000, monthlyIncomeByMonth: {}, recurringBills: [],
      expenses: [{ id: "e", monthKey: "2027-02" as const, date: "2027-02-03", amount: 50, merchant: "Sample", categoryId: "x", createdAt: 1 }],
      goals: [{ id: "g", name: "Sample", target: 500, saved: 9000 }],
    };
    // 5 for writing it down, 100 for the month, and no more than the goal itself
    expect(skill(data({ budget }), "wealth").xp).toBe(5 + 100 + 100);
  });

  it("gives every skill of the app a place in the total", () => {
    const d = data({ workouts: [workout("w", "2027-03-01")], tasks: [task("t", "2027-03-01")] });
    expect(summarizeRpg(d, emptyRpg(), TODAY).xp).toBe(80 + 15);
  });
});

it("never takes a level away", () => {
  const state = { ...emptyRpg(), level: 9, skills: { strength: 4 } };
  const now = summarizeRpg(data(), state, TODAY);
  expect(now).toMatchObject({ level: 9, into: 0 });
  expect(now.skills.find((s) => s.id === "strength")).toMatchObject({ level: 4, into: 0 });
});

describe("practice", () => {
  it("adds up per session, not per save", () => {
    const first = addSession(emptyPractice(), { id: "cards-1", kind: "cards", date: TODAY, amount: 3 });
    const more = addSession(first, { id: "cards-1", kind: "cards", date: TODAY, amount: 5 });
    expect(more.sessions).toEqual([{ id: "cards-1", kind: "cards", date: TODAY, amount: 5 }]);
    expect(addSession(more, { id: "cards-1", kind: "cards", date: TODAY, amount: 5 })).toBe(more);
  });

  it("takes over what was studied before it was kept, once", () => {
    const at = (day: string) => new Date(`${day}T12:00:00`).getTime();
    const cards = [
      { id: "a", updatedAt: at("2027-03-01"), known: true }, { id: "b", updatedAt: at("2027-03-01"), learn: 1 as const },
      { id: "c", updatedAt: at("2027-03-02"), starred: true },
    ];
    const filled = backfillCards(emptyPractice(), cards);
    expect(filled.sessions).toEqual([{ id: "past-2027-03-01", kind: "cards", date: "2027-03-01", amount: 2 }]);
    expect(backfillCards(filled, [...cards, { id: "d", updatedAt: at("2027-03-05"), known: true }])).toBe(filled);
    expect(backfillCards(emptyPractice(), [])).toMatchObject({ filled: true, sessions: [] });
  });

  it("gives Mind XP for focus time and cards", () => {
    const sessions = [
      { id: "focus-1", kind: "focus" as const, date: TODAY, amount: 25 }, { id: "cards-1", kind: "cards" as const, date: TODAY, amount: 10 },
    ];
    expect(skill(data({ sessions }), "mind").xp).toBe(25 + 20);
  });
});

describe("quests", () => {
  const everything = data({ hasCards: true, habits: [habit("h", [])] });

  it("are three a day and three a week, each for another skill, and stay the same", () => {
    for (let day = 1; day <= 28; day++) {
      const today = `2027-02-${String(day).padStart(2, "0")}`;
      const quests = questsFor(everything, emptyRpg(), today);
      for (const every of ["day", "week"]) {
        const list = quests.filter((q) => q.every === every);
        expect(list).toHaveLength(3);
        expect(new Set(list.map((q) => q.skill)).size).toBe(3);
      }
      expect(questsFor(everything, emptyRpg(), today)).toEqual(quests);
    }
  });

  it("only ask for what you use", () => {
    for (let day = 1; day <= 28; day++) {
      const ids = questsFor(data(), emptyRpg(), `2027-02-${String(day).padStart(2, "0")}`).map((q) => q.id).join();
      expect(ids).not.toMatch(/habits|cards|stops/);
    }
  });

  it("ask about the trip while you're on it, and not for the gym", () => {
    const quests = questsFor({ ...everything, trips: [trip(TODAY, 2)] }, emptyRpg(), TODAY).filter((q) => q.every === "day");
    expect(quests[0]).toMatchObject({ id: `day-${TODAY}-stops`, have: 2, done: true });
    expect(quests.some((q) => q.id.endsWith("-workout"))).toBe(false);
  });

  it("can be claimed once, and a finished one from the day before too", () => {
    const d = { ...everything, trips: [trip(TODAY, 2)] };
    const quest = questsFor(d, emptyRpg(), TODAY)[0];
    const state = claim(emptyRpg(), quest, 5);
    expect(state.claimed).toEqual([{ id: quest.id, at: 5 }]);
    expect(claim(state, quest, 6)).toBe(state);
    expect(summarizeRpg(d, state, TODAY).xp - summarizeRpg(d, emptyRpg(), TODAY).xp).toBe(quest.xp);
    expect(claim(emptyRpg(), { ...quest, done: false }, 5)).toEqual(emptyRpg());

    const next = questsFor(d, emptyRpg(), "2027-03-11");
    expect(next.find((q) => q.id === quest.id)).toMatchObject({ late: true, done: true });
    expect(readyToClaim(questsFor(d, state, "2027-03-11")).some((q) => q.id === quest.id)).toBe(false);
  });

  it("count three a day at most, whatever is in the file", () => {
    const claimed = ["a", "b", "c", "d", "e"].map((x) => ({ id: `day-2027-03-01-${x}`, at: 1 }));
    expect(summarizeRpg(data(), { ...emptyRpg(), claimed }, TODAY).xp).toBe(75);
  });
});

describe("badges and titles", () => {
  const d = data({ workouts: [workout("w", "2027-03-01")], habits: [habit("h", ["2027-03-01", "2027-03-02", "2027-03-03", "2027-03-05", "2027-03-06", "2027-03-08", "2027-03-09"], [1, 2, 3, 5, 6])] });

  it("keep a badge once it's earned", () => {
    const badges = summarizeRpg(d, emptyRpg(), TODAY).badges;
    expect(badges.find((b) => b.id === "workouts-1")).toMatchObject({ have: 1, earned: true });
    // Days off don't break a run
    expect(badges.find((b) => b.id === "run-7")).toMatchObject({ have: 7, earned: true });
    const kept = { ...emptyRpg(), badges: [{ id: "workouts-25", on: "2027-01-01" }] };
    expect(summarizeRpg(d, kept, TODAY).badges.find((b) => b.id === "workouts-25")).toMatchObject({ earned: true, on: "2027-01-01" });
  });

  it("use the title that was picked, or the best one for the level", () => {
    const at = (level: number, title?: string) => chosenTitle(summarizeRpg(data(), { ...emptyRpg(), level, title }, TODAY).titles, title);
    expect(at(1)).toBe("Newcomer");
    expect(at(10)).toBe("Adventurer");
    expect(at(10, "regular")).toBe("Regular");
    // Not earned, so not shown
    expect(at(1, "legend")).toBe("Newcomer");
  });
});

describe("news", () => {
  const d = data({ workouts: Array.from({ length: 4 }, (_, i) => workout(`w${i}`, `2027-03-0${i + 1}`)) });

  it("stays quiet the first time, when everything so far is counted", () => {
    const { state, news } = announce(emptyRpg(), summarizeRpg(d, emptyRpg(), TODAY), TODAY);
    expect(news).toBeNull();
    expect(state).toMatchObject({ level: 3, skills: { strength: 3 }, badges: [{ id: "workouts-1", on: TODAY }] });
    expect(announce(state, summarizeRpg(d, state, TODAY), TODAY)).toEqual({ state, news: null });
  });

  it("tells about a new level, skill and badge once", () => {
    const before = { ...emptyRpg(), level: 2, skills: { strength: 2 } };
    const { state, news } = announce(before, summarizeRpg(d, before, TODAY), TODAY);
    expect(news).toMatchObject({ level: 3, skills: [{ id: "strength", level: 3 }], badges: ["First workout"] });
    expect(announce(state, summarizeRpg(d, state, TODAY), TODAY).news).toBeNull();
  });
});

it("collects a day's records in one place", () => {
  const facts = factsByDay(data({ workouts: [workout("a", TODAY, 5)], tasks: [task("t", TODAY)], trips: [trip(TODAY, 1)] }), TODAY);
  expect(facts.get(TODAY)).toMatchObject({ workouts: 1, sets: 5, tasks: 1, stops: 1, tripDays: 1 });
});
