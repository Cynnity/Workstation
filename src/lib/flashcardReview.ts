import { daysBetween, shiftDateKey } from "@/lib/when";
import type {
  CardProgress,
  Flashcard,
  FlashcardProgressState,
  FlashcardSet,
  Schedule,
} from "@/types/flashcards";
import type { WorkspaceItem } from "@/types/records";

export type Grade = "again" | "hard" | "good" | "easy";

export const NEW_PER_DAY = 20;
const START_EASE = 2.5;
const MIN_EASE = 1.3;
const MAX_INTERVAL = 365;

const lastReview = ([due, interval]: Schedule) => shiftDateKey(due, -interval);

/** When a card comes back after this answer. The better it went, the longer it takes. */
export function nextSchedule(old: Schedule | undefined, grade: Grade, today: string): Schedule {
  const [, interval, ease, lapses] = old ?? [today, 0, START_EASE, 0];
  if (grade === "again") {
    return [today, 0, Math.max(MIN_EASE, round2(ease - 0.2)), lapses + 1];
  }
  const waited = old ? Math.max(0, daysBetween(lastReview(old), today)) : 0;
  // Remembering it longer than planned counts for half
  const base = waited > interval ? interval + (waited - interval) / 2 : waited;
  const early = waited < interval;
  const grow = (factor: number, first: number) => {
    const days = interval === 0 ? first : Math.round(base * factor);
    return early ? Math.max(interval, days) : Math.max(1, days);
  };

  const hard = grow(1.2, 1);
  const good = Math.max(hard, interval === 1 && !early ? 3 : 0, grow(ease, 1));
  const easy = Math.max(good + 1, grow(ease * 1.3, 4));
  const days = Math.min(MAX_INTERVAL, { hard, good, easy }[grade]);
  const nextEase = { hard: ease - 0.15, good: ease, easy: ease + 0.15 }[grade];
  return [shiftDateKey(today, days), days, Math.max(MIN_EASE, round2(nextEase)), lapses];
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** The day of a set's exam. Canvas can move a task, so its own date comes first. */
export function examDate(set: FlashcardSet, tasks: Pick<WorkspaceItem, "id" | "date">[]): string | undefined {
  const { exam } = set;
  return exam && (tasks.find((t) => t.id === exam.taskId)?.date || exam.date);
}

/** The exam a set is being studied for, or null when there is none ahead. */
export function examState(set: FlashcardSet, tasks: Pick<WorkspaceItem, "id" | "date">[], today: string) {
  const date = examDate(set, tasks);
  if (!date || date < today) return null;
  return { date, daysLeft: daysBetween(today, date), from: set.exam!.from };
}

/** Something to see on both sides */
export const isComplete = (card: Flashcard) => Boolean(card.term && (card.definition || card.picture));

type ProgressMap = ReadonlyMap<string, CardProgress>;
const mapOf = (progress: FlashcardProgressState): ProgressMap => new Map(progress.cards.map((c) => [c.id, c]));

/** Cards an exam plan still has to bring up, and how many of them belong to today. */
function toCover(
  set: FlashcardSet,
  exam: NonNullable<ReturnType<typeof examState>>,
  known: ProgressMap,
  today: string,
) {
  const open: Flashcard[] = [];
  let startedToday = 0;
  for (const card of set.cards.filter(isComplete)) {
    const p = known.get(card.id);
    if (!p?.schedule || lastReview(p.schedule) < exam.from) open.push(card);
    else if (p.started === today) startedToday++;
  }
  // The day before the exam is for going over everything once more
  const studyDays = Math.max(1, exam.daysLeft - 1);
  const perDay = Math.ceil((open.length + startedToday) / studyDays);
  return { open, perDay, left: Math.max(0, perDay - startedToday) };
}

export interface ExamPlan {
  date: string;
  daysLeft: number;
  /** Cards that haven't come up yet */
  toCover: number;
  perDay: number;
  /** The day the last of them comes up */
  doneBy: string;
}

export function examPlan(
  set: FlashcardSet,
  progress: FlashcardProgressState,
  tasks: Pick<WorkspaceItem, "id" | "date">[],
  today: string,
): ExamPlan | null {
  const exam = examState(set, tasks, today);
  if (!exam) return null;
  const { open, perDay, left } = toCover(set, exam, mapOf(progress), today);
  const after = perDay > 0 ? Math.ceil((open.length - left) / perDay) : 0;
  return { date: exam.date, daysLeft: exam.daysLeft, toCover: open.length, perDay, doneBy: shiftDateKey(today, after) };
}

export interface ReviewItem {
  set: FlashcardSet;
  card: Flashcard;
  /** Comes up for the first time, or the first time for this exam */
  fresh: boolean;
}

/** What to go over today: cards that are due, longest overdue first, then new ones. */
export function reviewList(
  sets: FlashcardSet[],
  progress: FlashcardProgressState,
  tasks: Pick<WorkspaceItem, "id" | "date">[],
  today: string,
  onlySet?: string,
): ReviewItem[] {
  const known = mapOf(progress);
  const due: (ReviewItem & { at: string })[] = [];
  const freshBySet: ReviewItem[][] = [];
  const fresh: ReviewItem[] = [];
  let newLeft = progress.newPerDay ?? NEW_PER_DAY;

  for (const set of sets) {
    const exam = examState(set, tasks, today);
    if (!exam) newLeft -= set.cards.filter((c) => known.get(c.id)?.started === today).length;
    if (onlySet ? set.id !== onlySet : set.reviewOff) continue;
    const plan = exam && toCover(set, exam, known, today);
    const waiting = new Set(plan?.open.map((c) => c.id));
    if (plan) fresh.push(...plan.open.slice(0, plan.left).map((card) => ({ set, card, fresh: true })));
    const unseen: ReviewItem[] = [];
    for (const card of set.cards) {
      if (!isComplete(card) || waiting.has(card.id)) continue;
      const schedule = known.get(card.id)?.schedule;
      if (!schedule) {
        unseen.push({ set, card, fresh: true });
        continue;
      }
      const at = exam ? dueBefore(schedule, exam.date) : schedule[0];
      if (at <= today) due.push({ set, card, fresh: false, at });
    }
    freshBySet.push(unseen);
  }

  // One from each set in turn, so a big set doesn't hold up the others
  const longest = Math.max(0, ...freshBySet.map((l) => l.length));
  for (let i = 0; i < longest && newLeft > 0; i++) {
    for (const list of freshBySet) {
      if (i < list.length && newLeft-- > 0) fresh.push(list[i]);
    }
  }
  due.sort((a, b) => a.at.localeCompare(b.at));
  return [...due.map(({ set, card, fresh: isFresh }) => ({ set, card, fresh: isFresh })), ...fresh];
}

/** Halfway to the exam at the latest, and never after it. */
function dueBefore(schedule: Schedule, exam: string): string {
  const last = lastReview(schedule);
  const halfway = shiftDateKey(last, Math.max(1, Math.round(daysBetween(last, exam) / 2)));
  return halfway < schedule[0] ? halfway : schedule[0];
}

/** The day a card with this schedule is shown again, which an exam can bring forward. */
export function comesBack(
  set: FlashcardSet,
  schedule: Schedule,
  tasks: Pick<WorkspaceItem, "id" | "date">[],
  today: string,
): string {
  const exam = examState(set, tasks, today);
  return exam ? dueBefore(schedule, exam.date) : schedule[0];
}

export function reviewSummary(...args: Parameters<typeof reviewList>) {
  const list = reviewList(...args);
  const fresh = list.filter((r) => r.fresh).length;
  return { due: list.length - fresh, fresh, total: list.length };
}

/** A card's progress after a review. Coming up for the first time counts for the day's new cards. */
export function reviewed(
  old: CardProgress | undefined,
  cardId: string,
  grade: Grade,
  today: string,
  fresh: boolean,
): Omit<CardProgress, "updatedAt"> {
  return {
    ...old,
    id: cardId,
    schedule: nextSchedule(old?.schedule, grade, today),
    ...(fresh && { started: today }),
  };
}
