import { inkOf } from "@/lib/utils";
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Brain,
  CalendarClock,
  Check,
  CloudSun,
  Dumbbell,
  Flame,
  Gamepad2,
  Hourglass,
  Layers,
  Maximize2,
  Music2,
  Pause,
  Link2,
  PenLine,
  Play,
  Repeat,
  RotateCcw,
  Swords,
  Timer,
  Tv,
  Wallet,
  X,
} from "lucide-react";
import { getTodayDateKey, getTodayPrompt, WIDGET_CATALOG } from "@/config/widgets";
import { AnimeWidget } from "@/components/anime/AnimeWidget";
import { LinksWidget } from "@/components/hub/LinksWidget";
import { FlashcardsWidget, type DueCards } from "@/components/flashcards/FlashcardsWidget";
import { GamesWidget } from "@/components/games/GamesWidget";
import { RpgWidget } from "@/components/rpg/RpgWidget";
import type { Rpg } from "@/hooks/useRpg";
import type { Games } from "@/hooks/useGames";
import type { HubLink } from "@/types/hub";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { UpcomingWidget } from "@/components/home/UpcomingWidget";
import type { UpcomingItem } from "@/lib/upcoming";
import type { ShiftsState } from "@/types/shifts";
import { CountdownWidget } from "@/components/countdowns/CountdownWidget";
import { HabitList } from "@/components/habits/HabitList";
import { CardsSummary } from "@/components/home/CardsSummary";
import { FocusSoundButton } from "@/components/home/FocusSoundButton";
import type { CardCollection } from "@/hooks/useCardCollection";
import type { Habits } from "@/hooks/useHabits";
import type { FocusSoundId } from "@/lib/focusSound";
import type { Countdown, Habit } from "@/types/life";
import { SpotifyWidget } from "@/components/music/SpotifyWidget";
import type { Music } from "@/hooks/useMusic";
import type { AnimeShows } from "@/hooks/useAnimeShows";
import { TIMER_PRESETS, useFocusClock, type FocusTimer } from "@/hooks/useFocusTimer";
import { formatCurrency } from "@/lib/budget";
import type { AnimeAiringItem, WeatherData } from "@/lib/liveApis";
import type { BudgetMonthMetrics } from "@/types/budget";
import type { WorkspaceItem } from "@/types/records";
import type { RankInfo } from "@/types/workouts";
import type {
  GridDensity,
  WidgetInstance,
  WidgetSize,
  WidgetType,
} from "@/types/workstation";
import { formatDay } from "@/lib/when";

export interface LiveWidgetContext {
  timer: FocusTimer;
  activityMap: Record<string, number>;
  onCheckIn: () => void;
  dailyReflection: string;
  reflectionSavedAt: number | null;
  onSaveReflection: (text: string) => void;
  budgetMetrics: BudgetMonthMetrics;
  onOpenBudget: () => void;
  plannerItems: WorkspaceItem[];
  onOpenPlanner: () => void;
  onOpenWorkouts: () => void;
  overallRank?: RankInfo;
  workoutsLast7Days: number;
  hasActiveWorkout?: boolean;
  weather: WeatherData | null;
  animeItems: AnimeAiringItem[];
  anime: AnimeShows;
  onOpenAnime: () => void;
  music: Music;
  onOpenMusic: () => void;
  focusSound: { sound: FocusSoundId; choose: (sound: FocusSoundId) => void };
  habits: Habits;
  onEditHabit: (habit: Habit | null) => void;
  countdowns: Countdown[];
  onOpenCountdowns: () => void;
  shifts: ShiftsState;
  onOpenShifts: () => void;
  onOpenUpcoming: (item: UpcomingItem) => void;
  cardCollection: CardCollection;
  onOpenCards: () => void;
  games: Games;
  onOpenGames: () => void;
  dueCards: DueCards;
  /** With an id it opens that, such as today's review */
  onOpenFlashcards: (id?: string) => void;
  rpg: Rpg;
  onOpenRpg: () => void;
  links: HubLink[];
  onOpenHub: () => void;
  feedErrors: { weather: boolean; anime: boolean };
  onCaptureNote: (text: string) => void;
  onOpenSync: () => void;
}

interface WidgetCardProps {
  instance: WidgetInstance;
  index: number;
  total: number;
  customizing: boolean;
  density: GridDensity;
  live: LiveWidgetContext;
  onMove: (id: string, direction: -1 | 1) => void;
  onCycleSize: (id: string) => void;
  onRemove: (id: string) => void;
}

const CARD_SPRING = {
  type: "spring" as const,
  stiffness: 360,
  damping: 32,
  mass: 0.85,
};

function getSpanClass(size: WidgetSize, density: GridDensity): string {
  const compact = density === "compact";
  switch (size) {
    case "2x2":
      return compact
        ? "sm:col-span-2 sm:row-span-2 min-h-[264px]"
        : "sm:col-span-2 sm:row-span-2 min-h-[296px]";
    case "2x1":
      return compact
        ? "sm:col-span-2 sm:row-span-1 sm:min-h-[138px]"
        : "sm:col-span-2 sm:row-span-1 sm:min-h-[156px]";
    case "1x1":
    default:
      return compact
        ? "col-span-1 row-span-1 sm:min-h-[138px]"
        : "col-span-1 row-span-1 sm:min-h-[156px]";
  }
}

function getWidgetIcon(type: WidgetType) {
  switch (type) {
    case "upcoming":
      return CalendarClock;
    case "focus-timer":
      return Timer;
    case "streak-heatmap":
      return Flame;
    case "weather":
      return CloudSun;
    case "spotify":
      return Music2;
    case "anime":
      return Tv;
    case "budget-snapshot":
      return Wallet;
    case "planner-queue":
      return CalendarClock;
    case "workout-streak":
      return Dumbbell;
    case "journal-prompt":
      return BookOpen;
    case "quick-capture":
      return PenLine;
    case "links":
      return Link2;
    case "games":
      return Gamepad2;
    case "flashcards":
      return Brain;
    case "rpg":
      return Swords;
    case "habits":
      return Repeat;
    case "countdowns":
      return Hourglass;
    case "cards":
      return Layers;
  }
}

function computeStreak(activityMap: Record<string, number>): number {
  let streak = 0;
  const cursor = new Date();
  const todayKey = getTodayDateKey(cursor);
  if ((activityMap[todayKey] ?? 0) === 0) {
    // Allow streak to continue if user hasn't checked in yet today
    cursor.setDate(cursor.getDate() - 1);
  }
  while (true) {
    const key = getTodayDateKey(cursor);
    if ((activityMap[key] ?? 0) > 0) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

function buildHeatmapDays(count: number): string[] {
  const days: string[] = [];
  const cursor = new Date();
  cursor.setDate(cursor.getDate() - (count - 1));
  for (let i = 0; i < count; i++) {
    days.push(getTodayDateKey(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

function DailyReflectionBody({
  value,
  savedAt,
  onSave,
}: {
  value: string;
  savedAt: number | null;
  onSave: (text: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  useEffect(() => {
    // savedAt outlives this card, so only react to a save that just happened
    if (!savedAt || Date.now() - savedAt > 1600) return;
    setJustSaved(true);
    const t = window.setTimeout(() => setJustSaved(false), 1600);
    return () => window.clearTimeout(t);
  }, [savedAt]);

  const prompt = getTodayPrompt();
  const dirty = draft !== value;

  return (
    <div className="mt-2.5 flex flex-1 flex-col justify-between gap-2">
      <p className="line-clamp-2 text-[11px] leading-relaxed text-ink-soft">
        &ldquo;{prompt}&rdquo;
      </p>

      <div className="flex items-center gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && draft.trim()) {
              onSave(draft.trim());
            }
          }}
          placeholder="Write a quick line for today…"
          aria-label="Today's reflection"
          className="min-w-0 flex-1 rounded-lg border border-line/[0.08] bg-line/[0.03] px-2.5 py-1.5 text-[12px] text-ink placeholder:text-ink-muted focus:border-line/[0.2] focus:outline-none"
        />
        <button
          type="button"
          onClick={() => onSave(draft.trim())}
          disabled={!draft.trim() || (!dirty && !justSaved)}
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-line/[0.1] px-2.5 text-[11px] font-medium transition-colors disabled:opacity-40"
          style={
            justSaved
              ? {
                  backgroundColor: "var(--ws-accent-soft)",
                  color: "var(--ws-accent)",
                  borderColor: "transparent",
                }
              : {
                  backgroundColor: "rgb(var(--line-rgb) / 0.06)",
                  color: "var(--text-primary)",
                }
          }
        >
          {justSaved ? (
            <>
              <Check className="h-3 w-3" />
              Saved
            </>
          ) : (
            "Save"
          )}
        </button>
      </div>
    </div>
  );
}

function QuickCaptureBody({ onSave }: { onSave: (text: string) => void }) {
  const [draft, setDraft] = useState("");
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    if (!justSaved) return;
    const t = window.setTimeout(() => setJustSaved(false), 1600);
    return () => window.clearTimeout(t);
  }, [justSaved]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    onSave(draft);
    setDraft("");
    setJustSaved(true);
  }

  return (
    <form onSubmit={handleSubmit} className="mt-auto flex flex-col gap-2 pt-2.5">
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Drop a thought or link…"
          aria-label="Quick note"
          className="min-w-0 flex-1 rounded-lg border border-line/[0.08] bg-line/[0.03] px-2.5 py-1.5 text-[12px] text-ink placeholder:text-ink-muted focus:border-line/[0.2] focus:outline-none"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          className="h-8 shrink-0 rounded-lg border border-line/[0.1] bg-line/[0.06] px-2.5 text-[11px] font-medium text-ink transition-colors disabled:opacity-40"
        >
          Save
        </button>
      </div>
      <div role="status" className="text-[11px] text-ink-muted">
        {justSaved ? "Saved to Journal" : "Saves as a draft in Journal"}
      </div>
    </form>
  );
}

function FocusTimerWidget({
  size,
  timer,
  focusSound,
}: Pick<LiveWidgetContext, "timer" | "focusSound"> & { size: WidgetSize }) {
  const { formatted, progress } = useFocusClock(timer);
  return (
    <div className="mt-auto flex flex-col gap-2.5">
      {size === "2x1" && (
        <div className="flex items-center gap-1">
          {TIMER_PRESETS.map((preset) => {
            const active = timer.presetMinutes === preset.minutes;
            return (
              <button
                key={preset.minutes}
                type="button"
                onClick={() => timer.selectPreset(preset.minutes)}
                aria-pressed={active}
                className={`rounded-md border px-2 py-0.5 font-mono text-[11px] transition-colors ${
                  active
                    ? "border-transparent text-on-accent"
                    : "border-line/[0.08] bg-line/[0.03] text-ink-soft hover:text-ink"
                }`}
                style={
                  active
                    ? { backgroundColor: "var(--ws-accent)" }
                    : undefined
                }
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      )}
      <div className="flex items-end justify-between gap-2">
        <span className="font-mono text-3xl font-semibold tracking-tight text-ink">
          {formatted}
        </span>
        <div className="flex items-center gap-1.5">
          <FocusSoundButton
            sound={focusSound.sound}
            onChoose={focusSound.choose}
          />
          {timer.isDirty && (
            <button
              type="button"
              onClick={timer.reset}
              aria-label="Reset focus timer"
              title="Reset"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line/[0.08] bg-line/[0.03] text-ink-soft transition-colors hover:bg-line/[0.09] hover:text-ink"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          )}
          <button
            type="button"
            onClick={timer.toggle}
            aria-label={timer.running ? "Pause timer" : "Start timer"}
            title={timer.running ? "Pause" : "Start focus session"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border transition-all active:scale-95"
            style={
              timer.running
                ? {
                    backgroundColor: "var(--ws-accent)",
                    color: "var(--on-accent)",
                    borderColor: "transparent",
                  }
                : {
                    backgroundColor: "rgb(var(--line-rgb) / 0.06)",
                    color: "var(--text-primary)",
                    borderColor: "rgb(var(--line-rgb) / 0.12)",
                  }
            }
          >
            {timer.running ? (
              <Pause className="h-3.5 w-3.5" />
            ) : (
              <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />
            )}
          </button>
        </div>
      </div>
      <div className="h-1 w-full overflow-hidden rounded-full bg-line/[0.07]">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${Math.max(timer.running || timer.isDirty ? progress * 100 : 0, timer.isDirty ? 4 : 0)}%`,
            backgroundColor: "var(--ws-accent)",
          }}
        />
      </div>
    </div>
  );
}

function WidgetPreviewBody({
  type,
  size,
  live,
}: {
  type: WidgetType;
  size: WidgetSize;
  live: LiveWidgetContext;
}) {
  switch (type) {
    case "focus-timer":
      return <FocusTimerWidget size={size} timer={live.timer} focusSound={live.focusSound} />;

    case "streak-heatmap": {
      const todayKey = getTodayDateKey();
      const todayCount = live.activityMap[todayKey] ?? 0;
      const streak = computeStreak(live.activityMap);
      const cellCount = size === "2x1" ? 70 : 21;
      const days = buildHeatmapDays(cellCount);

      return (
        <div className="mt-2.5 flex flex-1 flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-2xl font-semibold tracking-tight text-ink">
                {streak}d
              </span>
              <span className="text-[11px] text-ink-soft">
                {streak === 1 ? "day streak" : "streak"}
              </span>
            </div>
            <button
              type="button"
              onClick={live.onCheckIn}
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 pointer-coarse:py-2 text-[11px] font-medium transition-all active:scale-95"
              style={
                todayCount > 0
                  ? {
                      backgroundColor: "var(--ws-accent-soft)",
                      color: "var(--ws-accent)",
                      borderColor: "transparent",
                    }
                  : {
                      backgroundColor: "rgb(var(--line-rgb) / 0.05)",
                      color: "var(--text-primary)",
                      borderColor: "rgb(var(--line-rgb) / 0.12)",
                    }
              }
            >
              <Check className="h-3 w-3" />
              {todayCount > 0 ? `${todayCount} today` : "Check in"}
            </button>
          </div>

          <div
            className={`grid gap-[3px] ${
              size === "2x1" ? "grid-cols-14" : "grid-cols-7"
            }`}
            style={{
              gridTemplateColumns:
                size === "2x1" ? "repeat(14, minmax(0, 1fr))" : "repeat(7, minmax(0, 1fr))",
            }}
            role="img"
            aria-label={`Activity over the last ${cellCount} days: ${days.filter((key) => (live.activityMap[key] ?? 0) > 0).length} active days`}
          >
            {days.map((key) => {
              const count = live.activityMap[key] ?? 0;
              const isToday = key === todayKey;
              const opacity =
                count === 0 ? 0 : count === 1 ? 0.38 : count === 2 ? 0.62 : 0.92;
              return (
                <div
                  key={key}
                  title={`${key}: ${count} ${count === 1 ? "action" : "actions"}`}
                  className={`aspect-square rounded-[3px] transition-colors ${
                    isToday ? "ring-1 ring-line/35" : ""
                  }`}
                  style={{
                    backgroundColor:
                      count === 0 ? "rgb(var(--line-rgb) / 0.05)" : "var(--ws-accent)",
                    opacity: count === 0 ? 1 : opacity,
                  }}
                />
              );
            })}
          </div>
        </div>
      );
    }

    case "weather": {
      const w = live.weather;
      return (
        <button
          type="button"
          onClick={live.onOpenSync}
          title="Click to change weather city"
          className="mt-auto flex w-full items-end justify-between gap-2 text-left transition-opacity hover:opacity-90"
        >
          <div>
            <div className="font-mono text-3xl font-semibold tracking-tight text-ink">
              {w ? `${w.tempF}°` : "—"}
            </div>
            <div className="mt-0.5 truncate text-[11px] text-ink-soft">
              {w ? `${w.condition} · ${w.city.split(",")[0]}` : live.feedErrors.weather
                  ? "Weather unavailable offline"
                  : "Loading weather…"}
            </div>
          </div>
          {size === "2x1" && w?.hourly && w.hourly.length > 0 && (
            <div className="flex shrink-0 items-center gap-2.5 text-center text-[11px]">
              {w.hourly.map((hr) => (
                <div key={hr.timeLabel} className="space-y-0.5">
                  <div className="text-ink-muted">{hr.timeLabel}</div>
                  <div className="font-mono font-medium text-ink">
                    {hr.tempF}°
                  </div>
                </div>
              ))}
            </div>
          )}
        </button>
      );
    }

    case "spotify":
      return (
        <SpotifyWidget
          music={live.music}
          small={size === "1x1"}
          onOpen={live.onOpenMusic}
        />
      );

    case "anime":
      return (
        <AnimeWidget
          limit={size === "2x2" ? 4 : 2}
          upcoming={live.animeItems}
          failed={live.feedErrors.anime}
          anime={live.anime}
          onOpen={live.onOpenAnime}
        />
      );

    case "habits":
      return (
        <div className="mt-2 flex flex-1 flex-col justify-between gap-1">
          <HabitList
            habits={live.habits}
            limit={size === "2x2" ? 6 : 3}
            onEdit={live.onEditHabit}
          />
          {live.habits.habits.length > 0 && (
            <button
              type="button"
              onClick={() => live.onEditHabit(null)}
              className="self-start px-2.5 py-1 text-[12px] font-medium text-ink-soft hover:text-ink"
            >
              Add a habit
            </button>
          )}
        </div>
      );

    case "games":
      return <GamesWidget games={live.games} wide={size !== "1x1"} onOpen={live.onOpenGames} />;

    case "flashcards":
      return (
        <FlashcardsWidget
          due={live.dueCards}
          onOpen={() => live.onOpenFlashcards()}
          onReview={() => live.onOpenFlashcards("review")}
        />
      );

    case "rpg":
      return <RpgWidget rpg={live.rpg} wide={size !== "1x1"} onOpen={live.onOpenRpg} />;

    case "links":
      return (
        <LinksWidget
          links={live.links}
          limit={size === "1x1" ? 4 : size === "2x1" ? 10 : 18}
          onOpen={live.onOpenHub}
        />
      );

    case "upcoming":
      return (
        <UpcomingWidget
          shifts={live.shifts}
          tasks={live.plannerItems}
          countdowns={live.countdowns}
          limit={size === "2x2" ? 7 : size === "2x1" ? 4 : 3}
          onOpen={live.onOpenUpcoming}
          onSetUpShifts={live.onOpenShifts}
        />
      );

    case "countdowns":
      return (
        <CountdownWidget
          items={live.countdowns}
          limit={size === "2x1" ? 3 : 2}
          onOpen={live.onOpenCountdowns}
        />
      );

    case "cards":
      return (
        <button
          type="button"
          onClick={live.onOpenCards}
          title="Open Cards"
          className="mt-auto w-full pt-2.5 text-left transition-opacity hover:opacity-90"
        >
          <CardsSummary collection={live.cardCollection} limit={size === "2x1" ? 3 : 2} />
        </button>
      );

    case "budget-snapshot": {
      const m = live.budgetMetrics;
      const isNegative = m.safeToSpend < 0;
      const pct = Math.min(
        100,
        Math.max(0, Math.round(m.safeRatio * 100)),
      );
      return (
        <button
          type="button"
          onClick={live.onOpenBudget}
          className="mt-auto flex w-full flex-col gap-3 text-left transition-opacity hover:opacity-90"
          title="Open Budget module"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <div className="text-[11px] text-ink-muted">Safe to Spend</div>
              <div
                className="font-mono text-2xl font-semibold tracking-tight"
                style={{ color: isNegative ? "var(--danger)" : "var(--text-primary)" }}
              >
                <AnimatedNumber value={m.safeToSpend} format={formatCurrency} />
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-ink-muted">Daily Pace</div>
              <div
                className="font-mono text-sm font-medium transition-colors duration-300"
                style={{ color: isNegative ? "var(--danger)" : "var(--ws-accent)" }}
              >
                {m.daysRemaining > 0
                  ? `${formatCurrency(m.dailyPace)} / day`
                  : "Closed"}
              </div>
            </div>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-line/[0.07]">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${pct}%`,
                backgroundColor: isNegative ? "var(--danger)" : "var(--ws-accent)",
              }}
            />
          </div>
        </button>
      );
    }

    case "planner-queue": {
      const openTasks = live.plannerItems
        .filter((item) => item.status !== "Done")
        .sort((a, b) => a.date.localeCompare(b.date));
      const pool = openTasks.length > 0 ? openTasks : live.plannerItems;
      const limit = size === "2x2" ? 4 : size === "2x1" ? 2 : 1;
      const shown = pool.slice(0, limit);

      return (
        <button
          type="button"
          onClick={live.onOpenPlanner}
          className="mt-3 flex w-full flex-1 flex-col justify-between gap-2 text-left transition-opacity hover:opacity-90"
          title="Open Planner"
        >
          <div className="space-y-2">
            {shown.length === 0 ? (
              <div className="rounded-lg border border-dashed border-line/[0.1] px-2.5 py-3 text-[11px] text-ink-muted">
                No tasks scheduled — click to open Planner.
              </div>
            ) : (
              shown.map((task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-line/[0.06] bg-line/[0.025] px-2.5 py-2"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-[4px] border"
                      style={{
                        borderColor:
                          task.status === "Done"
                            ? "var(--ws-accent)"
                            : "rgb(var(--line-rgb) / 0.22)",
                        backgroundColor:
                          task.status === "Done"
                            ? "var(--ws-accent)"
                            : "transparent",
                      }}
                    />
                    <span className="truncate text-[12px] text-ink">
                      {task.title}
                    </span>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-ink-muted">
                    {formatDay(task.date)}
                  </span>
                </div>
              ))
            )}
          </div>
          {size === "2x2" && (
            <div className="text-[11px] text-ink-muted">
              {openTasks.length} open {openTasks.length === 1 ? "task" : "tasks"} · Click to open Planner
            </div>
          )}
        </button>
      );
    }

    case "workout-streak": {
      const rank = live.overallRank;
      const count = live.workoutsLast7Days;
      const target = 5;
      return (
        <button
          type="button"
          onClick={live.onOpenWorkouts}
          className="mt-auto flex w-full items-end justify-between gap-2 text-left transition-opacity hover:opacity-90"
          title="Open Workouts tracker"
        >
          <div className="min-w-0">
            <div className="text-[11px] text-ink-muted">
              {live.hasActiveWorkout ? "Session active" : "Lifter rank"}
            </div>
            <div
              className="truncate text-lg font-semibold tracking-tight"
              style={{ color: rank ? inkOf(rank.color) : "var(--text-primary)" }}
            >
              {rank ? rank.label : "Unranked"}
            </div>
            <div className="mt-0.5 text-[11px] text-ink-soft">
              {count} / {target} in the last 7 days
            </div>
          </div>
          <div className="flex shrink-0 items-end gap-1">
            {[0, 1, 2, 3, 4].map((i) => (
              <span
                key={i}
                className="w-1.5 rounded-full transition-colors duration-300"
                style={{
                  height: `${14 + (i % 3) * 6}px`,
                  backgroundColor:
                    i < count ? "var(--ws-accent)" : "rgb(var(--line-rgb) / 0.1)",
                }}
              />
            ))}
          </div>
        </button>
      );
    }

    case "journal-prompt":
      return (
        <DailyReflectionBody
          value={live.dailyReflection}
          savedAt={live.reflectionSavedAt}
          onSave={live.onSaveReflection}
        />
      );

    case "quick-capture":
      return <QuickCaptureBody onSave={live.onCaptureNote} />;
  }
}

export function WidgetCard({
  instance,
  index,
  total,
  customizing,
  density,
  live,
  onMove,
  onCycleSize,
  onRemove,
}: WidgetCardProps) {
  const def = WIDGET_CATALOG[instance.type];
  const Icon = getWidgetIcon(instance.type);
  const canResize = def.allowedSizes.length > 1;

  return (
    <motion.article
      layout
      initial={{ opacity: 0, scale: 0.96, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.94 }}
      transition={CARD_SPRING}
      className={`group relative flex flex-col overflow-hidden rounded-2xl border transition-colors ${
        density === "compact" ? "p-3.5" : "p-4"
      } ${getSpanClass(instance.size, density)} ${
        customizing
          ? "border-line/[0.16] ring-1 ring-line/[0.04]"
          : "border-line/[0.08] hover:border-line/[0.14]"
      }`}
      style={{ backgroundColor: "var(--bg-card)" }}
    >
      {/* Subtle top-edge specular highlight */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px opacity-60"
        style={{
          background:
            "linear-gradient(90deg, transparent 0%, rgb(var(--line-rgb) / 0.16) 50%, transparent 100%)",
        }}
      />

      {/* Header row */}
      <div className="flex items-start justify-between gap-2 max-sm:mb-2">
        <div className="flex min-w-0 items-center gap-2">
          <div
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-line/[0.08]"
            style={{ backgroundColor: "var(--bg-sidebar)" }}
          >
            <Icon
              className="h-3.5 w-3.5 transition-colors duration-300"
              style={{ color: "var(--ws-accent)" }}
            />
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-[13px] font-medium text-ink">
              {def.title}
            </h2>
            {customizing && (
              <p className="truncate text-[11px] text-ink-muted">
                {def.category} · {instance.size}
              </p>
            )}
          </div>
        </div>

        {/* Customize controls */}
        {customizing ? (
          <div
            className="flex shrink-0 items-center gap-1 rounded-lg border border-line/[0.1] p-0.5"
            style={{ backgroundColor: "var(--bg-sidebar)" }}
          >
            <button
              type="button"
              onClick={() => onMove(instance.id, -1)}
              disabled={index === 0}
              aria-label={`Move ${def.title} earlier`}
              title="Move earlier"
              className="flex h-6 w-6 items-center justify-center rounded text-ink-soft transition-colors hover:bg-line/[0.08] hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent"
            >
              <ArrowUp className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => onMove(instance.id, 1)}
              disabled={index === total - 1}
              aria-label={`Move ${def.title} later`}
              title="Move later"
              className="flex h-6 w-6 items-center justify-center rounded text-ink-soft transition-colors hover:bg-line/[0.08] hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent"
            >
              <ArrowDown className="h-3 w-3" />
            </button>
            {canResize && (
              <button
                type="button"
                onClick={() => onCycleSize(instance.id)}
                aria-label={`Resize ${def.title}`}
                title="Cycle card size"
                className="flex h-6 items-center gap-1 rounded px-1.5 font-mono text-[11px] text-ink-soft transition-colors hover:bg-line/[0.08] hover:text-ink"
              >
                <Maximize2 className="h-2.5 w-2.5" />
                <span>{instance.size}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onRemove(instance.id)}
              aria-label={`Remove ${def.title}`}
              title="Remove widget"
              className="flex h-6 w-6 items-center justify-center rounded text-ink-soft transition-colors hover:bg-red-500/20 hover:text-danger"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ) : null}
      </div>

      {/* Body */}
      <WidgetPreviewBody type={instance.type} size={instance.size} live={live} />
    </motion.article>
  );
}
