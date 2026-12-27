import { byHero, recordOf } from "@/lib/deadlock";
import { formatCurrency } from "@/lib/budget";
import type { BudgetCategory, ExpenseEntry } from "@/types/budget";
import type { CardItem } from "@/types/cards";
import type { DeadlockAssets, Game, Match } from "@/types/games";
import type { Habit } from "@/types/life";
import type { WorkspaceItem } from "@/types/records";
import type { CompletedWorkout } from "@/types/workouts";

export interface RecapData {
  tasks: WorkspaceItem[];
  journal: WorkspaceItem[];
  expenses: ExpenseEntry[];
  categories: BudgetCategory[];
  history: CompletedWorkout[];
  habits: Habit[];
  activity: Record<string, number>;
  games: Game[];
  matches: Match[];
  heroes: DeadlockAssets["heroes"];
  cards: CardItem[];
}

export type RecapTopic = "days" | "tasks" | "gym" | "habits" | "money" | "journal" | "games" | "deadlock" | "cards";

export interface RecapSlide {
  topic: RecapTopic;
  value: number;
  /** How the value is written, when it isn't a plain number */
  money?: true;
  label: string;
  details: string[];
}

/** The past year during January, so there's time to look back. */
export function recapYear(today: string): number {
  const [year, month] = today.split("-").map(Number);
  return month === 1 ? year - 1 : year;
}

export const longestRun = (days: string[]): number => {
  let best = 0;
  let run = 0;
  let last = NaN;
  for (const day of [...new Set(days)].sort()) {
    const at = Date.parse(day) / 86_400_000;
    run = at - last === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    last = at;
  }
  return best;
};

const say = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
function most<T>(list: T[], keyOf: (item: T) => string, amount: (item: T) => number = () => 1) {
  const totals = new Map<string, number>();
  for (const item of list) totals.set(keyOf(item), (totals.get(keyOf(item)) ?? 0) + amount(item));
  return [...totals].sort((a, b) => b[1] - a[1])[0] as [string, number] | undefined;
}
const monthName = (key: string) =>
  new Date(`${key}-15T12:00:00`).toLocaleDateString(undefined, { month: "long" });

/** One slide per part of the app that was used that year. */
export function getYearRecap(year: number, data: RecapData): RecapSlide[] {
  const inYear = (date: string) => date.startsWith(`${year}-`);
  const msInYear = (ms: number) => new Date(ms).getFullYear() === year;
  const slides: RecapSlide[] = [];
  const add = (slide: Omit<RecapSlide, "details"> & { details: (string | false | undefined)[] }) => {
    if (slide.value > 0) slides.push({ ...slide, details: slide.details.filter((d): d is string => Boolean(d)) });
  };

  const active = Object.keys(data.activity).filter((d) => inYear(d) && data.activity[d] > 0);
  const run = longestRun(active);
  const busiest = most(active, (d) => d.slice(0, 7), (d) => data.activity[d]);
  add({
    topic: "days", value: active.length, label: active.length === 1 ? "day you showed up" : "days you showed up",
    details: [run > 1 && `${run} days in a row at best`, busiest && active.length > 5 && `${monthName(busiest[0])} was your busiest month`],
  });

  const done = data.tasks.filter((t) => inYear(t.date) && t.status === "Done");
  const tag = most(done.filter((t) => t.tag), (t) => t.tag);
  add({
    topic: "tasks", value: done.length, label: done.length === 1 ? "task finished" : "tasks finished",
    details: [tag && `Most of them for ${tag[0]}`],
  });

  const workouts = data.history.filter((h) => inYear(h.date));
  const records = workouts.reduce((s, h) => s + h.prCount, 0);
  const minutes = Math.round(workouts.reduce((s, h) => s + h.durationSeconds, 0) / 60);
  const unit = workouts[0]?.unit;
  const volume = Math.round(workouts.filter((h) => h.unit === unit).reduce((s, h) => s + h.totalVolume, 0));
  add({
    topic: "gym", value: workouts.length, label: workouts.length === 1 ? "workout" : "workouts",
    details: [
      volume > 0 && `${volume.toLocaleString()} ${unit} lifted`,
      records > 0 && say(records, "personal record"),
      minutes >= 60 && `${say(Math.round(minutes / 60), "hour")} of training`,
    ],
  });

  const checks = data.habits.map((h) => ({ name: h.name, days: Object.keys(h.done).filter(inYear) }));
  const best = [...checks].sort((a, b) => b.days.length - a.days.length)[0];
  const checked = checks.reduce((s, h) => s + h.days.length, 0);
  add({
    topic: "habits", value: checked, label: checked === 1 ? "habit checked off" : "habits checked off",
    details: [best && `${best.name} led with ${say(best.days.length, "day")}`],
  });

  const spent = data.expenses.filter((e) => inYear(e.date));
  const category = most(spent, (e) => e.categoryId, (e) => e.amount);
  const place = most(spent, (e) => e.merchant);
  add({
    topic: "money", value: spent.reduce((s, e) => s + e.amount, 0), money: true, label: "spent",
    details: [
      category && `${formatCurrency(category[1])} on ${data.categories.find((c) => c.id === category[0])?.name ?? "one category"}`,
      place && place[1] > 2 && `${place[1]} times at ${place[0]}`,
    ],
  });

  const notes = data.journal.filter((j) => inYear(j.date));
  add({ topic: "journal", value: notes.length, label: notes.length === 1 ? "journal entry" : "journal entries", details: [] });

  const finished = data.games.filter((g) => g.finishedOn && inYear(g.finishedOn));
  const favorite = [...finished].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))[0];
  add({
    topic: "games", value: finished.length, label: finished.length === 1 ? "game finished" : "games finished",
    details: [favorite && (favorite.rating ? `Your favorite: ${favorite.title}` : favorite.title)],
  });

  const matches = data.matches.filter((m) => msInYear(m.start));
  const record = recordOf(matches);
  const hero = byHero(matches)[0];
  const hours = Math.round(matches.reduce((s, m) => s + m.seconds, 0) / 3600);
  add({
    topic: "deadlock", value: matches.length, label: matches.length === 1 ? "Deadlock match" : "Deadlock matches",
    details: [
      record.winRate !== null && `${record.winRate}% won`,
      hero && data.heroes[hero.hero] && `${data.heroes[hero.hero].name} in ${hero.played} of them`,
      hours > 0 && `${say(hours, "hour")} in game`,
    ],
  });

  const cards = data.cards.filter((c) => !c.wish && msInYear(c.addedAt));
  const count = cards.reduce((s, c) => s + c.qty, 0);
  const set = most(cards, (c) => c.setName, (c) => c.qty);
  add({
    topic: "cards", value: count, label: count === 1 ? "card collected" : "cards collected",
    details: [set && cards.length > 1 && `Most from ${set[0]}`],
  });
  return slides;
}
