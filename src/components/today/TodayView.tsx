import type { ReactNode } from "react";
import { motion } from "motion/react";
import {
  ArrowRight,
  BookOpen,
  Brain,
  CalendarCheck,
  Check,
  Dumbbell,
  Flame,
  GraduationCap,
  History,
  Layers,
  MapPin,
  MessageCircleQuestion,
  Play,
  Plus,
  Receipt,
  Repeat,
  Smile,
  Tv,
  Wallet,
} from "lucide-react";
import { leftovers } from "@/lib/dayPlan";
import { Button } from "@/components/ui/button";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import type { DueCards } from "@/components/flashcards/FlashcardsWidget";
import { HabitList } from "@/components/habits/HabitList";
import { ClassRow } from "@/components/hub/ClassRow";
import { recapYear } from "@/lib/yearRecap";
import type { Moods } from "@/hooks/useMoods";
import { MoodRow } from "./MoodRow";
import { classesOn } from "@/lib/hub";
import type { HubClass } from "@/types/hub";
import { CardsSummary } from "@/components/home/CardsSummary";
import { getTodayDateKey } from "@/config/widgets";
import type { AnimeShows } from "@/hooks/useAnimeShows";
import type { CardCollection } from "@/hooks/useCardCollection";
import type { Habits } from "@/hooks/useHabits";
import { useNow, useTodayKey } from "@/hooks/useNow";
import { sortShows, unwatched } from "@/lib/anime";
import type { Habit } from "@/types/life";
import { formatCurrency } from "@/lib/budget";
import { COMMAND_KEY_LABEL } from "@/lib/platform";
import {
  getAgenda,
  getRecapWeek,
  getCurrentTripStatus,
  getUpcomingBills,
  getWeekRecap,
  greeting,
  suggestWorkout,
  taskWhen,
} from "@/lib/today";
import { formatClock, formatDay } from "@/lib/when";
import type { BudgetMonthMetrics, BudgetState } from "@/types/budget";
import type { WorkspaceItem } from "@/types/records";
import type { TripState } from "@/types/trip";
import type { TabId } from "@/types/workstation";
import type { WorkoutStoreState, WorkoutTemplate } from "@/types/workouts";

interface TodayViewProps {
  tasks: WorkspaceItem[];
  journal: WorkspaceItem[];
  budget: BudgetState;
  metrics: BudgetMonthMetrics;
  workouts: WorkoutStoreState;
  trip: TripState;
  activity: Record<string, number>;
  onToggleTask: (task: WorkspaceItem) => void;
  onOpenTask: (id: string) => void;
  /** Opens the Day view of the planner */
  onPlanDay: () => void;
  onAskClaude: () => void;
  onQuickAdd: () => void;
  onStartWorkout: (template: WorkoutTemplate) => void;
  onOpenTab: (tab: TabId) => void;
  habits: Habits;
  onEditHabit: (habit: Habit | null) => void;
  classes: HubClass[];
  onOpenRecap: () => void;
  moods: Moods;
  onOpenPatterns: () => void;
  dueCards: DueCards;
  /** With an id it opens that, such as today's review */
  onOpenFlashcards: (id?: string) => void;
  onOpenNotebook: (classId: string) => void;
  cards: CardCollection;
  anime: AnimeShows;
  onOpenAnime: () => void;
}

/** Cards arrive one after the other when the section opens. */
const COLUMN = { shown: { transition: { staggerChildren: 0.05 } } };
const RISE = {
  hidden: { opacity: 0, y: 14 },
  shown: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] as const },
  },
};

function Card({
  icon: Icon,
  title,
  action,
  children,
}: {
  icon: typeof Wallet;
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <motion.section
      variants={RISE}
      className="rounded-2xl border border-line/[0.08] bg-card p-4 sm:p-5"
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="flex min-w-0 items-center gap-2 text-[14px] font-semibold text-ink">
          <Icon className="h-4 w-4 shrink-0 text-[var(--ws-accent)]" />
          <span className="truncate">{title}</span>
        </h2>
        {action}
      </div>
      {children}
    </motion.section>
  );
}

function LinkButton({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 rounded-md py-1 text-[12px] font-medium text-ink-soft hover:text-ink"
    >
      {children}
      <ArrowRight className="h-3 w-3" />
    </button>
  );
}

function TaskRow({
  task,
  today,
  late,
  onToggle,
  onOpen,
}: {
  task: WorkspaceItem;
  today: string;
  late?: string;
  onToggle: () => void;
  onOpen: () => void;
}) {
  const done = task.status === "Done";
  return (
    <motion.li layout="position" className="flex items-center gap-1">
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={task.title}
        onClick={onToggle}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg hover:bg-line/[0.05]"
      >
        <span
          className={`flex h-5 w-5 items-center justify-center rounded-full border-2 transition-colors ${
            done
              ? "border-transparent bg-[var(--ws-accent)] text-on-accent"
              : "border-line/[0.28]"
          }`}
        >
          {done && <Check className="h-3 w-3" strokeWidth={3} />}
        </span>
      </button>
      <button
        type="button"
        onClick={onOpen}
        title="Open in Planner"
        className="flex min-h-10 min-w-0 flex-1 items-center justify-between gap-3 rounded-lg px-1.5 text-left hover:bg-line/[0.05]"
      >
        <span
          className={`truncate text-[14px] ${
            done ? "text-ink-muted line-through" : "text-ink"
          }`}
        >
          {task.title}
        </span>
        <span
          className={`shrink-0 text-[12px] ${late ? "text-danger" : "text-ink-muted"}`}
        >
          {late ?? taskWhen(task, today)}
        </span>
      </button>
    </motion.li>
  );
}

function Stat({
  icon: Icon,
  value,
  label,
}: {
  icon: typeof Wallet;
  value: string;
  label: string;
}) {
  return (
    <div className="rounded-xl bg-line/[0.035] p-3">
      <Icon className="mb-2 h-3.5 w-3.5 text-ink-muted" />
      <div className="text-[17px] font-semibold tracking-tight text-ink">
        {value}
      </div>
      <div className="text-[12px] leading-snug text-ink-soft">{label}</div>
    </div>
  );
}

const plural = (n: number, one: string, many = `${one}s`) =>
  n === 1 ? one : many;

export function TodayView({
  tasks,
  journal,
  budget,
  metrics,
  workouts,
  trip,
  activity,
  onToggleTask,
  onOpenTask,
  onPlanDay,
  onAskClaude,
  onQuickAdd,
  onStartWorkout,
  onOpenTab,
  habits,
  onEditHabit,
  classes,
  onOpenRecap,
  moods,
  onOpenPatterns,
  dueCards,
  onOpenFlashcards,
  onOpenNotebook,
  cards,
  anime,
  onOpenAnime,
}: TodayViewProps) {
  const today = useTodayKey();
  const now = useNow(60_000);
  const classesToday = classesOn(classes, new Date(now).getDay());
  const agenda = getAgenda(tasks, today);
  const unfinished = leftovers(tasks, today).length;
  const open = agenda.today.filter((t) => t.status !== "Done").length;
  const bills = getUpcomingBills(budget.recurringBills, today);
  const spentToday = budget.expenses
    .filter((e) => e.date === today)
    .reduce((sum, e) => sum + e.amount, 0);
  // The daily pace is recalculated after each expense, so add today's back
  const allowance =
    (metrics.safeToSpend + spentToday) / Math.max(1, metrics.daysRemaining);
  const leftToday = allowance - spentToday;

  const trained = workouts.history.find((h) => h.date === today);
  const session = workouts.activeSession;
  const suggestion = suggestWorkout(workouts.templates, workouts.history);
  const status = getCurrentTripStatus(trip.days, now);

  // Episodes left to watch, and ones that come out later today
  const episodes = sortShows(anime.shows, anime.book, now).flatMap((show) => {
    const info = anime.book[show.id];
    const at = info?.next?.airingAt;
    const later = at !== undefined && at * 1000 > now && getTodayDateKey(new Date(at * 1000)) === today;
    const left = unwatched(show, info, now);
    return left > 0 || later ? [{ show, left, at }] : [];
  });

  const week = getRecapWeek(today);
  const recap = getWeekRecap(week, today, {
    tasks,
    journal,
    expenses: budget.expenses,
    history: workouts.history,
    activity,
  });
  const change = Math.round(recap.spent - recap.spentBefore);
  const topCategory = budget.categories.find(
    (c) => c.id === recap.topCategoryId,
  );

  return (
    <motion.div
      initial="hidden"
      animate="shown"
      className="space-y-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[13px] text-ink-soft">
            {new Date(now).toLocaleDateString(undefined, {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </p>
          <p className="text-xl font-semibold tracking-tight text-ink">
            {greeting(new Date(now).getHours())}.{" "}
            <span className="text-ink-soft">
              {open === 0
                ? "Nothing left to do today."
                : `${open} ${plural(open, "task")} to go.`}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2 sm:w-[28rem]">
          <button
            type="button"
            onClick={onQuickAdd}
            className="flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-line/[0.1] bg-card px-3.5 text-left text-[13px] text-ink-muted hover:border-line/[0.2]"
          >
            <Plus className="h-4 w-4 shrink-0 text-[var(--ws-accent)]" />
            <span className="min-w-0 flex-1 truncate">
              Add “gym tomorrow 6pm”
            </span>
            <kbd className="hidden rounded border border-line/[0.1] px-1.5 font-mono text-[11px] sm:inline">
              {COMMAND_KEY_LABEL}
            </kbd>
          </button>
          <Button variant="outline" onClick={onAskClaude} className="h-11 rounded-xl">
            <MessageCircleQuestion className="h-4 w-4 text-[var(--ws-accent)]" />
            Ask Claude
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
        <motion.div variants={COLUMN} className="min-w-0 space-y-4 lg:col-span-7">
          {classesToday.length > 0 && (
            <Card
              icon={GraduationCap}
              title="Classes"
              action={<LinkButton onClick={() => onOpenTab("hub")}>My Hub</LinkButton>}
            >
              <ul className="space-y-1">
                {classesToday.map((item) => (
                  <ClassRow key={item.id} item={item} now={now} onNotebook={onOpenNotebook} />
                ))}
              </ul>
            </Card>
          )}
          <Card
            icon={CalendarCheck}
            title="Tasks"
            action={
              <LinkButton onClick={onPlanDay}>Plan my day</LinkButton>
            }
          >
            {unfinished > 0 && (
              <button
                type="button"
                onClick={onPlanDay}
                className="mb-2 flex min-h-10 w-full items-center gap-2.5 rounded-lg bg-[var(--ws-accent-soft)] px-2.5 py-2 text-left text-[13px] text-ink"
              >
                <History className="h-4 w-4 shrink-0 text-[var(--ws-accent)]" />
                {unfinished} {plural(unfinished, "task")} from before {plural(unfinished, "wasn't", "weren't")} finished. Pick a new time.
              </button>
            )}
            {agenda.overdue.length > 0 && (
              <>
                <h3 className="mb-1 px-2.5 text-[12px] font-medium text-danger">
                  Overdue
                </h3>
                <ul className="mb-3">
                  {agenda.overdue.slice(0, 5).map((task) => (
                    <TaskRow
                      key={task.id}
                      task={task}
                      today={today}
                      late={formatDay(task.date, today)}
                      onToggle={() => onToggleTask(task)}
                      onOpen={() => onOpenTask(task.id)}
                    />
                  ))}
                </ul>
                {agenda.overdue.length > 5 && (
                  <p className="mb-3 px-2.5 text-[12px] text-ink-muted">
                    and {agenda.overdue.length - 5} more in Planner
                  </p>
                )}
              </>
            )}
            {agenda.today.length > 0 ? (
              <ul>
                {agenda.today.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    today={today}
                    onToggle={() => onToggleTask(task)}
                    onOpen={() => onOpenTask(task.id)}
                  />
                ))}
              </ul>
            ) : (
              <p className="px-2.5 py-3 text-[13px] text-ink-soft">
                Nothing planned for today.
              </p>
            )}
            {agenda.tomorrow.length > 0 && (
              <p className="mt-3 truncate border-t border-line/[0.07] px-2.5 pt-3 text-[12px] text-ink-muted">
                Tomorrow: {agenda.tomorrow.map((t) => t.title).join(", ")}
              </p>
            )}
          </Card>

          {dueCards.total > 0 && (
            <Card
              icon={Brain}
              title="Flashcards"
              action={<LinkButton onClick={() => onOpenFlashcards()}>All sets</LinkButton>}
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-[14px] text-ink">
                  {dueCards.total} {plural(dueCards.total, "card")} to review
                  {dueCards.fresh > 0 && <span className="text-ink-soft"> · {dueCards.fresh} new</span>}
                </p>
                <Button variant="accent" size="sm" onClick={() => onOpenFlashcards("review")}>Review</Button>
              </div>
            </Card>
          )}

          <Card
            icon={Repeat}
            title="Habits"
            action={
              habits.habits.length > 0 && (
                <LinkButton onClick={() => onEditHabit(null)}>Add</LinkButton>
              )
            }
          >
            <HabitList habits={habits} onEdit={onEditHabit} />
          </Card>

          <Card
            icon={Smile}
            title="How’s today?"
            action={<LinkButton onClick={onOpenPatterns}>Patterns</LinkButton>}
          >
            <MoodRow moods={moods} today={today} />
          </Card>

          <Card
            icon={Flame}
            title={week.complete ? "Your week in review" : "This week so far"}
            action={<LinkButton onClick={onOpenRecap}>Your {recapYear(today)}</LinkButton>}
          >
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat
                icon={CalendarCheck}
                value={String(recap.tasksDone)}
                label={`${plural(recap.tasksDone, "task")} done${
                  recap.tasksLeft > 0 ? `, ${recap.tasksLeft} open` : ""
                }`}
              />
              <Stat
                icon={Wallet}
                value={formatCurrency(recap.spent)}
                label={
                  topCategory ? `spent, most on ${topCategory.name}` : "spent"
                }
              />
              <Stat
                icon={Dumbbell}
                value={String(recap.workouts)}
                label={`${plural(recap.workouts, "workout")}${
                  recap.personalRecords > 0
                    ? `, ${recap.personalRecords} ${plural(recap.personalRecords, "record")}`
                    : ""
                }`}
              />
              <Stat
                icon={BookOpen}
                value={String(recap.journalEntries)}
                label={`journal ${plural(recap.journalEntries, "entry", "entries")}`}
              />
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-ink-soft">
              Active on {recap.activeDays} {plural(recap.activeDays, "day")}.
              {recap.spentBefore > 0 &&
                (change === 0
                  ? " Spending matches the week before."
                  : ` You spent ${formatCurrency(Math.abs(change))} ${
                      change < 0 ? "less" : "more"
                    } than ${week.complete ? "the week before" : "by this point last week"}.`)}
            </p>
          </Card>
        </motion.div>

        <motion.div variants={COLUMN} className="min-w-0 space-y-4 lg:col-span-5">
          <Card
            icon={Wallet}
            title="Money"
            action={
              <LinkButton onClick={() => onOpenTab("budget")}>
                Budget
              </LinkButton>
            }
          >
            <div
              className={`text-3xl font-semibold tracking-tight ${
                leftToday < 0 ? "text-danger" : "text-ink"
              }`}
            >
              <AnimatedNumber value={leftToday} format={formatCurrency} />
            </div>
            <p className="text-[13px] text-ink-soft">
              {leftToday < 0 ? "over today’s pace" : "left to spend today"}
              {spentToday > 0 && ` · ${formatCurrency(spentToday)} spent`}
            </p>
            <p className="mt-1 text-[12px] text-ink-muted">
              {formatCurrency(metrics.safeToSpend)} for the rest of the month
            </p>
            {bills.length > 0 && (
              <ul className="mt-3 space-y-1.5 border-t border-line/[0.07] pt-3">
                {bills.slice(0, 3).map(({ bill, date }) => (
                  <li
                    key={`${bill.id}${date}`}
                    className="flex items-center justify-between gap-3 text-[13px]"
                  >
                    <span className="flex min-w-0 items-center gap-2 text-ink">
                      <Receipt className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                      <span className="truncate">{bill.name}</span>
                    </span>
                    <span className="shrink-0 text-ink-soft">
                      {formatCurrency(bill.amount)} · {formatDay(date, today)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card
            icon={Dumbbell}
            title="Workout"
            action={
              <LinkButton onClick={() => onOpenTab("workouts")}>
                Workouts
              </LinkButton>
            }
          >
            {session ? (
              <div className="flex items-center justify-between gap-3">
                <p className="text-[14px] text-ink">
                  {session.name} is in progress
                </p>
                <Button size="sm" onClick={() => onOpenTab("workouts")}>
                  Continue
                </Button>
              </div>
            ) : trained ? (
              <p className="text-[14px] text-ink">
                {trained.name} done
                <span className="text-ink-soft">
                  {" "}
                  · {trained.setsCompleted}{" "}
                  {plural(trained.setsCompleted, "set")}
                  {trained.prCount > 0 &&
                    `, ${trained.prCount} ${plural(trained.prCount, "record")}`}
                </span>
              </p>
            ) : suggestion ? (
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-medium text-ink">
                    {suggestion.name}
                  </p>
                  <p className="text-[12px] text-ink-soft">
                    Next up · {suggestion.exerciseIds.length} exercises
                  </p>
                </div>
                <Button variant="accent" size="sm" onClick={() => onStartWorkout(suggestion)}>
                  <Play className="h-3.5 w-3.5" />
                  Start
                </Button>
              </div>
            ) : (
              <p className="text-[13px] text-ink-soft">
                Save a workout template to get a suggestion here.
              </p>
            )}
          </Card>

          {episodes.length > 0 && (
            <Card
              icon={Tv}
              title="New episodes"
              action={<LinkButton onClick={onOpenAnime}>My shows</LinkButton>}
            >
              <ul className="space-y-2">
                {episodes.slice(0, 4).map(({ show, left, at }) => (
                  <li key={show.id} className="flex items-center gap-3">
                    <img
                      src={show.image}
                      alt=""
                      loading="lazy"
                      className="h-11 w-8 shrink-0 rounded object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-ink">
                        {show.title}
                      </p>
                      <p className="text-[12px] text-ink-soft">
                        {left > 0
                          ? `Episode ${show.seen + 1}${left > 1 ? `, ${left} to watch` : " is out"}`
                          : `Out at ${new Date(at! * 1000).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`}
                      </p>
                    </div>
                    {left > 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => anime.setSeen(show.id, show.seen + 1)}
                        aria-label={`Mark episode ${show.seen + 1} of ${show.title} watched`}
                        className="shrink-0 border-line/[0.12] bg-line/[0.04]"
                      >
                        Watched
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {cards.cards.length > 0 && (
            <Card
              icon={Layers}
              title="Cards"
              action={<LinkButton onClick={() => onOpenTab("cards")}>Cards</LinkButton>}
            >
              <CardsSummary collection={cards} limit={3} />
            </Card>
          )}

          {status && status.phase !== "after" && (
            <Card
              icon={MapPin}
              title={trip.tripName}
              action={
                <LinkButton onClick={() => onOpenTab("japan")}>Trip</LinkButton>
              }
            >
              {status.phase === "before" ? (
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-semibold tracking-tight text-ink">
                    {status.daysLeft}
                  </span>
                  <span className="text-[13px] text-ink-soft">
                    {plural(status.daysLeft, "day")} until you leave
                  </span>
                </div>
              ) : (
                <>
                  <p className="text-[14px] font-medium text-ink">
                    {status.phase === "gap" ? "Next: " : ""}Day{" "}
                    {status.day.dayNumber} · {status.day.city}
                  </p>
                  <ul className="mt-2 space-y-1">
                    {status.day.stops.map((stop) => (
                      <li
                        key={stop.id}
                        className={`flex gap-3 text-[13px] ${
                          stop.visited
                            ? "text-ink-muted line-through"
                            : "text-ink-soft"
                        }`}
                      >
                        <span className="w-16 shrink-0 text-[12px] tabular-nums">
                          {stop.time && formatClock(stop.time)}
                        </span>
                        <span className="min-w-0 truncate">{stop.title}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Card>
          )}
        </motion.div>
      </div>
    </motion.div>
  );
}
