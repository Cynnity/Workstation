import { formatCurrency, formatDueDay, isPaid } from "@/lib/budget";
import { classFor, formatLength, isDeadline, lengthOf } from "@/lib/dayPlan";
import { COMMERCIAL_EXERCISES } from "@/lib/exercises";
import { isPlanned } from "@/lib/life";
import { fromLb } from "@/lib/ranks";
import { dayOf, formatHours } from "@/lib/shifts";
import { getAgenda } from "@/lib/today";
import { placeOf, rateOf, tripMoney } from "@/lib/tripPlace";
import { expenseYen } from "@/lib/tripExpenses";
import { formatClock, shiftDateKey, shortDate, WEEK, weekdayName } from "@/lib/when";
import { getTodayDateKey } from "@/config/widgets";
import type { BudgetMonthMetrics, RecurringBill } from "@/types/budget";
import type { FlashcardFolder, FlashcardSet } from "@/types/flashcards";
import type { HubClass, WifiNetwork } from "@/types/hub";
import type { Habit } from "@/types/life";
import type { WorkspaceItem } from "@/types/records";
import type { ShiftsState } from "@/types/shifts";
import type { TripState, TripBooking } from "@/types/trip";
import type { WorkoutSet, WorkoutStoreState } from "@/types/workouts";

/**
 * Turns parts of the app into plain text to paste into Claude. Every part picks the fields it
 * shares one by one, so a new field stays private until it's added here on purpose.
 */
export type Part = "tasks" | "shifts" | "workouts" | "habits" | "trip" | "classes" | "budget" | "journal";

export const PARTS: { id: Part; label: string; hint: string; /** Starts unticked every time */ careful?: true }[] = [
  { id: "tasks", label: "Tasks", hint: "Open ones for the next 2 weeks" },
  { id: "shifts", label: "Shifts", hint: "Your hours for the next 2 weeks, never your pay" },
  { id: "workouts", label: "Workouts", hint: "The last 4 weeks and your records" },
  { id: "habits", label: "Habits", hint: "How the last 2 weeks went" },
  { id: "trip", label: "Trip", hint: "Stops, times and what is booked" },
  { id: "classes", label: "Classes", hint: "Class times, and flashcards you pick" },
  { id: "budget", label: "Budget", hint: "This month’s income, bills and spending", careful: true },
  { id: "journal", label: "Journal", hint: "Everything you wrote in the last 2 weeks", careful: true },
];

export interface AskSources {
  now: number;
  tasks: WorkspaceItem[];
  journal: WorkspaceItem[];
  /** What the entries say, by page id. The short preview is used when one is missing. */
  journalNotes: Record<string, string>;
  shifts: ShiftsState;
  workouts: Pick<WorkoutStoreState, "unit" | "history" | "best1RmLb" | "customExercises">;
  habits: Habit[];
  trip: TripState;
  classes: HubClass[];
  folders: FlashcardFolder[];
  sets: FlashcardSet[];
  budget: { metrics: BudgetMonthMetrics; bills: RecurringBill[] };
  /** Only to take these out of the text */
  wifi: Pick<WifiNetwork, "password">[];
}

export const LEFT_OUT = "(left out)";

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const letters = (text: string) => text.replace(/[^\p{L}\p{N}]/gu, "");

/** Parts of a confirmation that look like a code and not like a word or a year. */
function codesIn(confirmation: string): string[] {
  return [confirmation, ...confirmation.split(/[\s,;:/|()]+/)]
    .filter((part) => /\d/.test(part) || /^[A-Z]{5,}$/.test(part))
    .map(letters)
    .filter((code) => code.length >= 4 && !/^(19|20)\d\d$/.test(code));
}

/** Takes out booking codes, seats, Wi-Fi passwords, pictures and web addresses, wherever they are. */
export function hideSecrets({
  bookings,
  wifi,
}: {
  bookings: Pick<TripBooking, "confirmation" | "seat">[];
  wifi: Pick<WifiNetwork, "password">[];
}): (text: string) => string {
  // Codes are also written with spaces or dashes: "1234-5678"
  const spread = (code: string) =>
    code.length < 6 ? escaped(code) : [...code].map(escaped).join("[\\s-]?");
  const seats = bookings.flatMap(({ seat }) => (seat ? [seat, ...(seat.match(/\b\d{1,3}[A-Z]\b/g) ?? [])] : []));
  const loose = [
    ...bookings.flatMap((b) => codesIn(b.confirmation)).map(spread),
    ...wifi.filter((w) => w.password.length >= 4).map((w) => escaped(w.password)),
  ];
  // Only a number could be anything, such as a date
  const exact = seats.filter((s) => /\d/.test(s) && /\p{L}/u.test(s)).map(escaped);
  // Longest first, or a part of a code would be taken out and the rest left
  const pattern = (parts: string[], flags: string) =>
    parts.length > 0
      ? new RegExp(`(^|[^\\p{L}\\p{N}])(?:${parts.sort((a, b) => b.length - a.length).join("|")})(?![\\p{L}\\p{N}])`, flags)
      : null;
  const patterns = [pattern(loose, "giu"), pattern(exact, "gu")];
  return (text) => {
    const plain = text
      .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
      .replace(/\b(?:https?:\/\/|www\.)[^\s)>\]]+/gi, LEFT_OUT)
      .replace(/\b[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}\/[^\s)>\]]*/gi, LEFT_OUT)
      .replace(/\bseats? *(?:number|no\.?|#)? *\d{1,3} ?[A-Z]?\b/gi, LEFT_OUT);
    return patterns.reduce((out, p) => (p ? out.replace(p, `$1${LEFT_OUT}`) : out), plain);
  };
}

const day = (date: string) => shortDate(date, true);
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();
const list = (lines: string[]) => lines.map((line) => `- ${line}`).join("\n");
const headed = (title: string, lines: string[]) => (lines.length > 0 ? `${title}:\n${list(lines)}` : "");
/** Parts that have something in them, with an empty line in between */
const blocks = (parts: string[]) => parts.filter(Boolean).join("\n\n");
const dated = (date: string) => /^\d{4}-\d{2}-\d{2}$/.test(date);
const weekdays = (days: number[]) => WEEK.filter((d) => days.includes(d)).map((d) => weekdayName(d)).join(", ");

function tasksText({ tasks, classes }: AskSources, today: string): string {
  const last = shiftDateKey(today, 14);
  const line = (item: WorkspaceItem) => {
    const due = isDeadline(item);
    const course = classFor(item, classes)?.name ?? (due ? item.metric : "");
    const when = `${due ? "due " : ""}${day(item.date)}${item.time ? `, ${formatClock(item.time)}` : ""}`;
    const plan = item.plannedAt
      ? `, planned ${day(item.plannedAt.slice(0, 10))}, ${formatClock(item.plannedAt.slice(11))} for ${formatLength(lengthOf(item))}`
      : "";
    return `${oneLine(item.title) || "Untitled task"}${course ? ` (${oneLine(course)})` : ""}: ${when}${plan}${item.status === "In Progress" ? ", already started" : ""}`;
  };
  const overdue = getAgenda(tasks, today).overdue;
  const coming = tasks
    .filter((t) => t.status !== "Done" && !overdue.includes(t))
    .filter((t) => t.date <= last || (t.plannedAt && t.plannedAt.slice(0, 10) <= last))
    .sort((a, b) => `${a.date} ${a.time ?? "99"}`.localeCompare(`${b.date} ${b.time ?? "99"}`));
  return blocks([headed("Overdue", overdue.map(line)), headed("Next 2 weeks", coming.map(line))]);
}

function shiftsText({ shifts }: AskSources, today: string): string {
  const days = Array.from({ length: 14 }, (_, i) => dayOf(shifts, shiftDateKey(today, i)));
  const lines = days.flatMap(({ date, shifts: list, timeOff }) => [
    ...(timeOff ? [`${day(date)}: time off`] : []),
    ...list.map(
      (s) =>
        `${day(date)}: ${formatClock(s.start)} to ${formatClock(s.end)}${s.end <= s.start ? " the next day" : ""}${s.breakMin ? `, ${s.breakMin} min break` : ""}`,
    ),
  ]);
  const total = days.flatMap((d) => d.shifts).reduce((sum, s) => sum + s.minutes, 0);
  return lines.length > 0 ? `${list(lines)}\n\nTogether: ${formatHours(total)} without breaks` : "";
}

function workoutsText({ workouts }: AskSources, today: string): string {
  const exercises = new Map([...COMMERCIAL_EXERCISES, ...workouts.customExercises].map((e) => [e.id, e]));
  /** "135 lb x 8, 6; 145 lb x 5" */
  const sets = (done: WorkoutSet[], unit: string) => {
    const groups: { weight: number; reps: number[] }[] = [];
    for (const { weight, reps } of done) {
      const group = groups[groups.length - 1];
      if (group?.weight === weight) group.reps.push(reps);
      else groups.push({ weight, reps: [reps] });
    }
    return groups.map((g) => `${g.weight > 0 ? `${g.weight} ${unit} x ` : ""}${g.reps.join(", ")}${g.weight > 0 ? "" : " reps"}`).join("; ");
  };
  const recent = workouts.history
    .filter((w) => w.date > shiftDateKey(today, -28) && w.date <= today)
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((w) => {
      const done = w.exercises.flatMap(({ exerciseId, sets: all }) => {
        const finished = all.filter((s) => s.completed);
        return finished.length > 0 ? [`${exercises.get(exerciseId)?.name ?? "Exercise"} ${sets(finished, w.unit)}`] : [];
      });
      return `${day(w.date)}, ${w.name} (${Math.round(w.durationSeconds / 60)} min)${done.length > 0 ? `: ${done.join(" | ")}` : ""}`;
    });
  const records = Object.entries(workouts.best1RmLb)
    .sort(([, a], [, b]) => b - a)
    .flatMap(([id, best]) => {
      const exercise = exercises.get(id);
      return exercise && !exercise.isBodyweight && best > 0
        ? [`${exercise.name}: ${Math.round(fromLb(best, workouts.unit))} ${workouts.unit}`]
        : [];
    });
  return blocks([headed("Last 4 weeks", recent), headed("Records, as the most I could lift once", records)]);
}

function habitsText({ habits }: AskSources, today: string): string {
  const days = Array.from({ length: 14 }, (_, i) => shiftDateKey(today, -i));
  return list(
    habits.map((habit) => {
      const from = getTodayDateKey(new Date(habit.createdAt));
      const done = days.filter((d) => habit.done[d]).length;
      // Today still counts as open
      const missed = days.filter((d) => !habit.done[d] && d >= from && d < today && isPlanned(habit, d)).length;
      const planned = habit.weekdays.length === 7 ? "every day" : weekdays(habit.weekdays);
      return `${habit.name} (${planned}): ${done} of ${done + missed} days done`;
    }),
  );
}

function tripText({ trip }: AskSources, withCosts: boolean): string {
  if (trip.days.length === 0 && !trip.bookings?.length) return "";
  const { currency } = placeOf(trip);
  const money = (amount: number) => tripMoney(amount, currency);
  const rate = rateOf(trip);
  const stops = trip.days.map((d) => {
    const lines = d.stops.map(
      (s) =>
        `${s.time ? `${formatClock(s.time)}: ` : ""}${oneLine(s.title)}${withCosts && s.costJpy > 0 ? `, about ${money(s.costJpy)}` : ""}${s.visited ? " (done)" : ""}`,
    );
    if (d.lastTrain) lines.push(`Last way back: ${formatClock(d.lastTrain.time)} from ${oneLine(d.lastTrain.from)}`);
    const title = [`Day ${d.dayNumber}`, dated(d.date) && day(d.date), d.city].filter(Boolean).join(", ");
    return `${title}:${lines.length > 0 ? `\n${list(lines)}` : " nothing yet"}`;
  });
  const booking = (b: TripBooking) =>
    `${b.type}: ${[oneLine(b.title), dated(b.date) && day(b.date), b.time && formatClock(b.time), b.endDate && dated(b.endDate) && `until ${day(b.endDate)}`].filter(Boolean).join(", ")}`;
  const sorted = [...(trip.bookings ?? [])].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  const costs = withCosts
    ? [
        `The whole trip may cost ${formatCurrency(trip.totalBudgetUsd)}${currency === "USD" ? "" : `, at ${rate} ${currency === "JPY" ? "yen" : currency} for a dollar`}.`,
        headed(
          "Spent or paid ahead",
          trip.expenses.map(
            (e) => `${dated(e.date) ? `${day(e.date)}: ` : ""}${oneLine(e.title)}, ${money(expenseYen(e, rate))} (${e.category})`,
          ),
        ),
      ]
    : [];
  return blocks([
    `${trip.tripName}. Times are on the clock of the place itself.`,
    ...stops,
    headed("Booked", sorted.filter((b) => !b.pending).map(booking)),
    headed("Not booked yet", sorted.filter((b) => b.pending).map(booking)),
    ...costs,
  ]);
}

/** Folders with cards in them, by the name of their class. */
export const cardFolders = ({ folders, sets, classes }: Pick<AskSources, "folders" | "sets" | "classes">) =>
  folders
    .map((f) => ({
      id: f.id,
      name: classes.find((c) => c.id === f.classId)?.name ?? f.name,
      cards: sets.filter((s) => s.folderId === f.id).reduce((sum, s) => sum + s.cards.length, 0),
    }))
    .filter((f) => f.cards > 0);

function classesText({ classes, sets }: AskSources, folders: string[]): string {
  const times = classes.map(
    (c) =>
      `${c.name}: ${c.days.length > 0 ? `${weekdays(c.days)}, ${formatClock(c.start)} to ${formatClock(c.end)}` : "online"}${c.place ? `, ${oneLine(c.place)}` : ""}`,
  );
  const cards = sets
    .filter((s) => s.folderId && folders.includes(s.folderId))
    .map((s) =>
      headed(
        `Flashcards, ${s.title}`,
        // A card with only a picture has nothing to read
        s.cards.filter((c) => c.term || c.definition).map((c) => `${oneLine(c.term)}: ${oneLine(c.definition)}`),
      ),
    );
  return blocks([headed("Class times", times), ...cards]);
}

function budgetText({ budget: { metrics, bills } }: AskSources): string {
  const money = (n: number) => formatCurrency(n, !Number.isInteger(n));
  const nameOf = (id: string) => metrics.categoryBreakdowns.find((c) => c.category.id === id)?.category.name ?? "Other";
  const active = bills.filter((b) => b.active).sort((a, b) => a.dueDay - b.dueDay);
  return blocks([
    `Income: ${money(metrics.predictedIncome)}\nLeft to spend this month: ${money(metrics.safeToSpend)}`,
    headed("Bills", active.map((b) => `${b.name}: ${money(b.amount)}, due on the ${formatDueDay(b.dueDay)}${isPaid(b, metrics.monthKey) ? ", paid this month" : ""}`)),
    headed(
      "Spent by category",
      metrics.categoryBreakdowns
        .filter((c) => c.spent > 0 || c.limit > 0)
        .map((c) => `${c.category.name}: ${money(c.spent)}${c.limit > 0 ? ` of ${money(c.limit)}` : ""}`),
    ),
    headed(
      "What I spent it on",
      [...metrics.monthExpenses]
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((e) => `${day(e.date)}: ${oneLine(e.merchant)}, ${money(e.amount)} (${nameOf(e.categoryId)})`),
    ),
  ]);
}

/** The journal entries that would be shared, newest first. */
export const recentEntries = (journal: WorkspaceItem[], today: string) =>
  journal.filter((j) => j.date > shiftDateKey(today, -14) && j.date <= today).sort((a, b) => b.date.localeCompare(a.date));

const journalText = ({ journal, journalNotes }: AskSources, today: string) =>
  blocks(
    recentEntries(journal, today).map((j) => {
      const words = (journalNotes[j.pageId] ?? j.excerpt).trim();
      return `${day(j.date)}, ${oneLine(j.title) || "Untitled"}${j.metric ? ` (${oneLine(j.metric)})` : ""}${words ? `:\n${words}` : ""}`;
    }),
  );

/** The text of every part, without secrets. Empty when there is nothing to share. */
export function sectionsOf(from: AskSources, folders: string[], withCosts = false): Record<Part, string> {
  const today = getTodayDateKey(new Date(from.now));
  const hide = hideSecrets({ bookings: from.trip.bookings ?? [], wifi: from.wifi });
  return {
    tasks: hide(tasksText(from, today)),
    shifts: hide(shiftsText(from, today)),
    workouts: hide(workoutsText(from, today)),
    habits: hide(habitsText(from, today)),
    trip: hide(tripText(from, withCosts)),
    classes: hide(classesText(from, folders)),
    budget: hide(budgetText(from)),
    journal: hide(journalText(from, today)),
  };
}

export interface AskChoice {
  question: string;
  parts: Part[];
  /** Flashcard folders */
  folders: string[];
}

/** Exactly what is copied: your question, then what you ticked. */
export function askText({ question, parts, folders }: AskChoice, from: AskSources): string {
  const sections = sectionsOf(from, folders, parts.includes("budget"));
  const shared = PARTS.filter((p) => parts.includes(p.id) && sections[p.id]).map((p) => `## ${p.label}\n\n${sections[p.id]}`);
  const now = new Date(from.now);
  const date = now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  const time = now.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return blocks([
    question.trim(),
    ...(shared.length > 0 ? [`This is from my own planner app. Right now it's ${date}, ${time}.`, ...shared] : []),
  ]);
}
