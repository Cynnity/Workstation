import { getMonthMetrics } from "@/lib/budget";
import { isPlanned } from "@/lib/life";
import { shiftDateKey } from "@/lib/when";
import type { BudgetState, MonthKey } from "@/types/budget";
import type { Habit } from "@/types/life";
import type { WorkspaceItem } from "@/types/records";
import type { PracticeSession, RpgState, SkillId } from "@/types/rpg";
import type { TripState } from "@/types/trip";
import type { CompletedWorkout } from "@/types/workouts";

/**
 * XP is never stored. It's counted from the records themselves, so everything
 * done before this existed counts too, and nothing can be counted twice.
 */
export interface RpgData {
  workouts: CompletedWorkout[];
  sessions: PracticeSession[];
  habits: Habit[];
  tasks: WorkspaceItem[];
  trips: TripState[];
  budget: BudgetState;
  /** Whether there are flashcards to study */
  hasCards: boolean;
}

export const SKILLS: { id: SkillId; name: string; from: string; color: string }[] = [
  { id: "strength", name: "Strength", from: "Workouts, sets and personal records", color: "#d4735a" },
  { id: "mind", name: "Mind", from: "Focus time and flashcards", color: "#8f9be0" },
  { id: "discipline", name: "Discipline", from: "Habits and finished tasks", color: "#62b587" },
  { id: "wealth", name: "Wealth", from: "Writing down spending, savings, and months within budget", color: "#d6b04c" },
  { id: "explorer", name: "Explorer", from: "Trip days and places you’ve been", color: "#e07a8f" },
];

/** What one day of each skill is worth at most, so ticking things on and off doesn't pay. */
const DAY_LIMIT: Record<SkillId, number> = { strength: 150, mind: 150, discipline: 100, wealth: 25, explorer: 150 };
const MONTH_XP = 100;
const DOLLARS_PER_XP = 5;
const GOAL_LIMIT = 300;
const SAVINGS_LIMIT = 1500;
const PER_PERIOD = 3;
const QUEST_XP = { day: 25, week: 100 };

/* Levels */

const FIRST_LEVEL = 100;
const STEP = 25;
/** All the XP it takes to get to a level */
export const xpForLevel = (level: number) => FIRST_LEVEL * (level - 1) + (STEP * (level - 1) * (level - 2)) / 2;

export interface LevelInfo {
  level: number;
  /** XP since this level, and how much the next one takes */
  into: number;
  need: number;
}

export function levelAt(xp: number): LevelInfo {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level += 1;
  return { level, into: xp - xpForLevel(level), need: xpForLevel(level + 1) - xpForLevel(level) };
}

/** Deleting records can lower the XP, but never the level. */
function keepLevel(xp: number, reached = 1): LevelInfo {
  const now = levelAt(xp);
  return now.level >= reached ? now : levelAt(xpForLevel(reached));
}

/* What was done, per day */

export interface DayFacts {
  workouts: number;
  sets: number;
  records: number;
  focus: number;
  cards: number;
  habits: number;
  tasks: number;
  expenses: number;
  stops: number;
  /** On a trip that day: 1 or more */
  tripDays: number;
}
const NOTHING: DayFacts = { workouts: 0, sets: 0, records: 0, focus: 0, cards: 0, habits: 0, tasks: 0, expenses: 0, stops: 0, tripDays: 0 };

export function factsByDay(data: RpgData, today: string): Map<string, DayFacts> {
  const days = new Map<string, DayFacts>();
  const add = (date: string, what: Partial<DayFacts>) => {
    if (!date || date > today) return;
    const day = days.get(date) ?? { ...NOTHING };
    for (const [key, amount] of Object.entries(what) as [keyof DayFacts, number][]) day[key] += amount;
    days.set(date, day);
  };
  for (const w of data.workouts) add(w.date, { workouts: 1, sets: w.setsCompleted, records: w.prCount });
  for (const s of data.sessions) add(s.date, s.kind === "focus" ? { focus: s.amount } : { cards: s.amount });
  for (const h of data.habits) for (const date of Object.keys(h.done)) add(date, { habits: 1 });
  // One that was planned for later is done now
  for (const t of data.tasks) if (t.status === "Done") add(t.date > today ? today : t.date, { tasks: 1 });
  for (const e of data.budget.expenses) add(e.date, { expenses: 1 });
  for (const trip of data.trips) {
    for (const e of trip.expenses) add(e.date, { expenses: 1 });
    for (const day of trip.days) add(day.date, { tripDays: 1, stops: day.stops.filter((s) => s.visited).length });
  }
  return days;
}

const dayXp: Record<SkillId, (f: DayFacts) => number> = {
  strength: (f) => f.workouts * 50 + f.sets * 3 + f.records * 10,
  mind: (f) => f.focus + f.cards * 2,
  discipline: (f) => f.habits * 10 + f.tasks * 15,
  wealth: (f) => f.expenses * 5,
  explorer: (f) => (f.tripDays > 0 ? 40 : 0) + f.stops * 15,
};
const limited = (skill: SkillId, facts: DayFacts) => Math.min(DAY_LIMIT[skill], Math.round(dayXp[skill](facts)));

/** Months that are over, had spending written down, and stayed within the income. */
function monthsWithinBudget(budget: BudgetState, today: string): number {
  const months = new Set(budget.expenses.map((e) => e.monthKey).filter((m) => m < today.slice(0, 7)));
  return [...months].filter((month: MonthKey) => {
    const { predictedIncome, safeToSpend } = getMonthMetrics(budget, month);
    return predictedIncome > 0 && safeToSpend >= 0;
  }).length;
}

const savedToward = (budget: BudgetState) => (budget.goals ?? []).map((g) => Math.max(0, Math.min(g.saved, g.target)));
const savingsXp = (budget: BudgetState) =>
  Math.min(SAVINGS_LIMIT, savedToward(budget).reduce((sum, saved) => sum + Math.min(GOAL_LIMIT, Math.floor(saved / DOLLARS_PER_XP)), 0));

/* Quests */

interface QuestKind {
  key: string;
  skill: SkillId;
  fact: keyof DayFacts;
  goal: number;
  text: string;
  /** Counts the days it was done on, and not how often */
  days?: true;
  /** Where you are, and what you use */
  when?: (at: { trip: boolean; habits: boolean; cards: boolean }) => boolean;
}

const QUESTS: Record<"day" | "week", QuestKind[]> = {
  day: [
    { key: "stops", skill: "explorer", fact: "stops", goal: 2, text: "Visit 2 places on your trip", when: (a) => a.trip },
    { key: "workout", skill: "strength", fact: "workouts", goal: 1, text: "Do a workout", when: (a) => !a.trip },
    { key: "focus", skill: "mind", fact: "focus", goal: 25, text: "Focus for 25 minutes", when: (a) => !a.trip },
    { key: "cards", skill: "mind", fact: "cards", goal: 10, text: "Study 10 flashcards", when: (a) => a.cards },
    { key: "tasks", skill: "discipline", fact: "tasks", goal: 2, text: "Finish 2 tasks" },
    { key: "habits", skill: "discipline", fact: "habits", goal: 2, text: "Tick off 2 habits", when: (a) => a.habits },
    { key: "spending", skill: "wealth", fact: "expenses", goal: 1, text: "Write down something you spent" },
  ],
  week: [
    { key: "stops", skill: "explorer", fact: "stops", goal: 8, text: "Visit 8 places on your trip", when: (a) => a.trip },
    { key: "workouts", skill: "strength", fact: "workouts", goal: 3, text: "Do 3 workouts", when: (a) => !a.trip },
    { key: "focus", skill: "mind", fact: "focus", goal: 120, text: "Focus for 2 hours in total", when: (a) => !a.trip },
    { key: "cards", skill: "mind", fact: "cards", goal: 50, text: "Study 50 flashcards", when: (a) => a.cards },
    { key: "tasks", skill: "discipline", fact: "tasks", goal: 7, text: "Finish 7 tasks" },
    { key: "habits", skill: "discipline", fact: "habits", goal: 10, text: "Tick off 10 habits", when: (a) => a.habits },
    { key: "spending", skill: "wealth", fact: "expenses", goal: 4, days: true, text: "Write down what you spent on 4 days" },
  ],
};

export interface Quest {
  id: string;
  every: "day" | "week";
  skill: SkillId;
  text: string;
  have: number;
  goal: number;
  done: boolean;
  claimed: boolean;
  /** From yesterday or last week, and still to claim */
  late: boolean;
  xp: number;
}

/** The same number for the same text on every device */
function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Weeks start on Monday, as in the week's recap */
export function mondayOf(date: string): string {
  return shiftDateKey(date, -((new Date(`${date}T12:00:00`).getDay() + 6) % 7));
}

function questsOf(every: "day" | "week", start: string, data: RpgData, facts: Map<string, DayFacts>, state: RpgState): Quest[] {
  const dates = Array.from({ length: every === "day" ? 1 : 7 }, (_, i) => shiftDateKey(start, i));
  const at = {
    trip: data.trips.some((trip) => trip.days.some((d) => dates.includes(d.date))),
    habits: data.habits.length > 0,
    cards: data.hasCards,
  };
  const claimed = new Set(state.claimed.map((c) => c.id));
  const picked: QuestKind[] = [];
  // Another three every time. While you're on a trip, one is always about it.
  const pool = QUESTS[every]
    .filter((q) => q.when?.(at) ?? true)
    .sort((a, b) => Number(b.key === "stops") - Number(a.key === "stops") || hash(start + a.key) - hash(start + b.key));
  for (const quest of pool) {
    if (picked.length < PER_PERIOD && !picked.some((p) => p.skill === quest.skill)) picked.push(quest);
  }
  return picked.map(({ key, skill, fact, goal, text, days }) => {
    const amounts = dates.map((d) => facts.get(d)?.[fact] ?? 0);
    const have = amounts.reduce((sum, n) => sum + (days ? Math.min(1, n) : n), 0);
    const id = `${every}-${start}-${key}`;
    return { id, every, skill, text, have, goal, done: have >= goal, claimed: claimed.has(id), late: false, xp: QUEST_XP[every] };
  });
}

/** Three for today and three for this week, and the ones finished before whose reward is still waiting. */
export function questsFor(data: RpgData, state: RpgState, today: string, facts = factsByDay(data, today)): Quest[] {
  const week = mondayOf(today);
  const late = [
    ...questsOf("day", shiftDateKey(today, -1), data, facts, state),
    ...questsOf("week", shiftDateKey(week, -7), data, facts, state),
  ];
  return [
    ...questsOf("day", today, data, facts, state),
    ...questsOf("week", week, data, facts, state),
    ...late.filter((q) => q.done && !q.claimed).map((q) => ({ ...q, late: true })),
  ];
}

export const readyToClaim = (quests: Quest[]) => quests.filter((q) => q.done && !q.claimed);

export function claim(state: RpgState, quest: Quest, at: number): RpgState {
  if (!quest.done || state.claimed.some((c) => c.id === quest.id)) return state;
  return { ...state, claimed: [...state.claimed, { id: quest.id, at }] };
}

function claimedXp({ claimed }: RpgState): number {
  const perPeriod = new Map<string, number>();
  let xp = 0;
  for (const id of new Set(claimed.map((c) => c.id))) {
    const match = /^(day|week)-(\d{4}-\d{2}-\d{2})-/.exec(id);
    if (!match) continue;
    const count = (perPeriod.get(match[0]) ?? 0) + 1;
    perPeriod.set(match[0], count);
    if (count <= PER_PERIOD) xp += QUEST_XP[match[1] as "day" | "week"];
  }
  return xp;
}

/* Badges and titles */

/** The longest row of planned days a habit was ever done. Days off don't break it. */
function bestRun(habit: Habit, today: string): number {
  const first = Object.keys(habit.done).sort()[0];
  let best = 0;
  let run = 0;
  for (let date = first; date && date <= today; date = shiftDateKey(date, 1)) {
    if (habit.done[date]) best = Math.max(best, (run += 1));
    else if (isPlanned(habit, date) && date !== today) run = 0;
  }
  return best;
}

type Counts = Record<"workouts" | "records" | "focus" | "cards" | "run" | "habits" | "tasks" | "months" | "goals" | "trips" | "stops", number>;

const BADGES: { id: string; name: string; hint: string; count: keyof Counts; goal: number; skill: SkillId }[] = [
  { id: "workouts-1", name: "First workout", hint: "Finish a workout", count: "workouts", goal: 1, skill: "strength" },
  { id: "workouts-25", name: "Regular at the gym", hint: "Finish 25 workouts", count: "workouts", goal: 25, skill: "strength" },
  { id: "workouts-100", name: "Hundred club", hint: "Finish 100 workouts", count: "workouts", goal: 100, skill: "strength" },
  { id: "records-10", name: "Record breaker", hint: "Set 10 personal records", count: "records", goal: 10, skill: "strength" },
  { id: "focus-600", name: "Deep work", hint: "Focus for 10 hours in total", count: "focus", goal: 600, skill: "mind" },
  { id: "cards-100", name: "Quick learner", hint: "Study 100 flashcards", count: "cards", goal: 100, skill: "mind" },
  { id: "cards-1000", name: "Walking library", hint: "Study 1,000 flashcards", count: "cards", goal: 1000, skill: "mind" },
  { id: "run-7", name: "On a roll", hint: "Do a habit 7 planned days in a row", count: "run", goal: 7, skill: "discipline" },
  { id: "run-30", name: "Second nature", hint: "Do a habit 30 planned days in a row", count: "run", goal: 30, skill: "discipline" },
  { id: "tasks-50", name: "Done and done", hint: "Finish 50 tasks", count: "tasks", goal: 50, skill: "discipline" },
  { id: "tasks-250", name: "Unstoppable", hint: "Finish 250 tasks", count: "tasks", goal: 250, skill: "discipline" },
  { id: "months-1", name: "In the green", hint: "End a month within your budget", count: "months", goal: 1, skill: "wealth" },
  { id: "months-6", name: "Half a year ahead", hint: "End 6 months within your budget", count: "months", goal: 6, skill: "wealth" },
  { id: "goals-1", name: "Worth the wait", hint: "Reach a savings goal", count: "goals", goal: 1, skill: "wealth" },
  { id: "trips-1", name: "Been there", hint: "Finish a trip", count: "trips", goal: 1, skill: "explorer" },
  { id: "stops-25", name: "Off the map", hint: "Visit 25 places on your trips", count: "stops", goal: 25, skill: "explorer" },
];

export interface Badge {
  id: string;
  name: string;
  hint: string;
  skill: SkillId;
  have: number;
  goal: number;
  earned: boolean;
  /** The day it was noticed */
  on?: string;
}

const TITLES: { id: string; name: string; skill?: SkillId; level: number }[] = [
  { id: "newcomer", name: "Newcomer", level: 1 },
  { id: "regular", name: "Regular", level: 5 },
  { id: "adventurer", name: "Adventurer", level: 10 },
  { id: "veteran", name: "Veteran", level: 20 },
  { id: "legend", name: "Legend", level: 40 },
  { id: "lifter", name: "Lifter", skill: "strength", level: 5 },
  { id: "powerhouse", name: "Powerhouse", skill: "strength", level: 15 },
  { id: "student", name: "Student", skill: "mind", level: 5 },
  { id: "scholar", name: "Scholar", skill: "mind", level: 15 },
  { id: "steady", name: "Steady Hand", skill: "discipline", level: 5 },
  { id: "unshakable", name: "Unshakable", skill: "discipline", level: 15 },
  { id: "saver", name: "Saver", skill: "wealth", level: 5 },
  { id: "treasurer", name: "Treasurer", skill: "wealth", level: 15 },
  { id: "wanderer", name: "Wanderer", skill: "explorer", level: 5 },
  { id: "pathfinder", name: "Pathfinder", skill: "explorer", level: 15 },
];

export interface Title {
  id: string;
  name: string;
  /** "Level 5" or "Strength level 5" */
  needs: string;
  earned: boolean;
}

/** The one that was picked, or the best one for the whole level. */
export function chosenTitle(titles: Title[], picked?: string): string {
  const earned = titles.filter((t) => t.earned);
  const general = earned.filter((t) => TITLES.some((x) => x.id === t.id && !x.skill));
  return (earned.find((t) => t.id === picked) ?? general[general.length - 1]).name;
}

/* All of it together */

export interface SkillInfo extends LevelInfo {
  id: SkillId;
  xp: number;
}

export interface RpgSummary extends LevelInfo {
  xp: number;
  /** Earned today, without quests */
  today: number;
  skills: SkillInfo[];
  quests: Quest[];
  badges: Badge[];
  titles: Title[];
}

export function summarizeRpg(data: RpgData, state: RpgState, today: string): RpgSummary {
  const facts = factsByDay(data, today);
  const days = [...facts.values()];
  const total = (fact: keyof DayFacts) => days.reduce((sum, f) => sum + f[fact], 0);
  const months = monthsWithinBudget(data.budget, today);

  const skills = SKILLS.map(({ id }): SkillInfo => {
    const xp = days.reduce((sum, f) => sum + limited(id, f), 0) + (id === "wealth" ? months * MONTH_XP + savingsXp(data.budget) : 0);
    return { id, xp, ...keepLevel(xp, state.skills?.[id]) };
  });
  const xp = skills.reduce((sum, s) => sum + s.xp, 0) + claimedXp(state);
  const whole = keepLevel(xp, state.level);

  const counts: Counts = {
    workouts: total("workouts"), records: total("records"), focus: total("focus"), cards: total("cards"),
    habits: total("habits"), tasks: total("tasks"), stops: total("stops"), months,
    run: Math.max(0, ...data.habits.map((h) => bestRun(h, today))),
    goals: (data.budget.goals ?? []).filter((g) => g.target > 0 && g.saved >= g.target).length,
    trips: data.trips.filter((t) => t.days.length > 0 && t.days.every((d) => d.date < today) && t.days.some((d) => d.stops.some((s) => s.visited))).length,
  };
  const now = facts.get(today);
  return {
    ...whole,
    xp,
    today: now ? SKILLS.reduce((sum, s) => sum + limited(s.id, now), 0) : 0,
    skills,
    quests: questsFor(data, state, today, facts),
    badges: BADGES.map(({ count, ...badge }) => {
      const kept = state.badges.find((b) => b.id === badge.id);
      return { ...badge, have: Math.min(badge.goal, counts[count]), earned: Boolean(kept) || counts[count] >= badge.goal, ...(kept && { on: kept.on }) };
    }),
    titles: TITLES.map(({ id, name, skill, level }) => ({
      id,
      name,
      needs: skill ? `${SKILLS.find((s) => s.id === skill)!.name} level ${level}` : `Level ${level}`,
      earned: (skill ? skills.find((s) => s.id === skill)!.level : whole.level) >= level,
    })),
  };
}

export interface RpgNews {
  /** The new level, when it went up */
  level?: number;
  skills: { id: SkillId; level: number }[];
  /** Names of badges and titles that are new */
  badges: string[];
  titles: string[];
}

/**
 * Remembers how far you are, and says what's new since the last time. The very
 * first time everything so far is counted quietly.
 */
export function announce(state: RpgState, now: RpgSummary, today: string): { state: RpgState; news: RpgNews | null } {
  const first = state.level === undefined;
  const skills = now.skills.filter((s) => s.level > (state.skills?.[s.id] ?? 1)).map(({ id, level }) => ({ id, level }));
  const badges = now.badges.filter((b) => b.earned && !b.on);
  const higher = now.level > (state.level ?? 0);
  if (!higher && skills.length === 0 && badges.length === 0) return { state, news: null };

  const next: RpgState = {
    ...state,
    level: now.level,
    skills: { ...state.skills, ...Object.fromEntries(skills.map((s) => [s.id, s.level])) },
    badges: [...state.badges, ...badges.map((b) => ({ id: b.id, on: today }))],
  };
  if (first) return { state: next, news: null };
  const had = (t: (typeof TITLES)[number]) => (t.skill ? (state.skills?.[t.skill] ?? 1) : state.level!) >= t.level;
  return {
    state: next,
    news: {
      ...(higher && { level: now.level }),
      skills,
      badges: badges.map((b) => b.name),
      titles: TITLES.filter((t) => !had(t) && now.titles.some((x) => x.id === t.id && x.earned)).map((t) => t.name),
    },
  };
}

export const emptyRpg = (): RpgState => ({ version: 1, updatedAt: 0, claimed: [], badges: [] });
