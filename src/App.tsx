import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { Search } from "lucide-react";
import { ConfirmProvider, useConfirm } from "@/components/ConfirmDialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { TAB_ORDER, TABS } from "@/config/tabs";
import { ACCENT_PRESETS, WIDGET_LIST } from "@/config/widgets";
import { completeDropboxPkceIfPresent } from "@/lib/dropbox";
import { COMMAND_KEY_LABEL } from "@/lib/platform";
import { DAY_VIEW } from "@/components/planner/planner";
import { formatLength } from "@/lib/dayPlan";
import { getCurrentTripStatus, suggestWorkout } from "@/lib/today";
import { watchForUpdates } from "@/lib/appUpdate";
import { coverUrl } from "@/lib/games";
import { useTheme } from "@/hooks/useTheme";
import { reviewSummary } from "@/lib/flashcardReview";
import { searchAll, type Found } from "@/lib/searchAll";
import type { Habit } from "@/types/life";
import type { MonthKey } from "@/types/budget";
import type { HubClass } from "@/types/hub";
import { completeSpotifySignIn } from "@/lib/spotify";
import { startAutoSync, syncNow } from "@/lib/sync";
import {
  fetchLiveWeather,
  fetchUpcomingAnime,
  loadCachedAnime,
  loadCachedWeather,
  refreshFxIfStale,
  type AnimeAiringItem,
  type WeatherData,
} from "@/lib/liveApis";
import { useAnimeShows } from "@/hooks/useAnimeShows";
import { useBudgetState } from "@/hooks/useBudgetState";
import { useFlashcards } from "@/hooks/useFlashcards";
import { useShifts } from "@/hooks/useShifts";
import { useDayHours } from "@/hooks/useDayHours";
import { useFocusTimer } from "@/hooks/useFocusTimer";
import { useCardCollection } from "@/hooks/useCardCollection";
import { useTrips } from "@/hooks/useTrips";
import { shoppingFor } from "@/lib/shopping";
import { placeOf } from "@/lib/tripPlace";
import { tripDates } from "@/lib/trips";
import { useShelf } from "@/hooks/useShelf";
import { useNotebooks } from "@/hooks/useNotebooks";
import { usePractice } from "@/hooks/usePractice";
import { useRpg, useRpgFile } from "@/hooks/useRpg";
import { LevelUp } from "@/components/rpg/LevelUp";
import { useShopping } from "@/hooks/useShopping";
import { useTodayKey } from "@/hooks/useNow";
import { useModuleRecords } from "@/hooks/useModuleRecords";
import { useCountdowns } from "@/hooks/useCountdowns";
import { useMoods } from "@/hooks/useMoods";
import { useFocusSound } from "@/hooks/useFocusSound";
import { useHabits } from "@/hooks/useHabits";
import { SectionBoundary } from "@/components/SectionBoundary";
import { useGames } from "@/hooks/useGames";
import { useHub } from "@/hooks/useHub";
import { useMusic } from "@/hooks/useMusic";
import { useQuickAdd } from "@/hooks/useQuickAdd";
import { useReminders } from "@/hooks/useReminders";
import { useBackupNotices } from "@/hooks/useBackupNotices";
import { useWhatsNew } from "@/hooks/useWhatsNew";
import { useWorkoutTracker } from "@/hooks/useWorkoutTracker";
import { useWorkstationState } from "@/hooks/useWorkstationState";
import { AppearancePopover } from "@/components/AppearancePopover";
import { BentoGrid } from "@/components/BentoGrid";
import { ToastProvider, useToast } from "@/components/ToastProvider";
import { CommandPalette } from "@/components/CommandPalette";
import { CoverBanner } from "@/components/CoverBanner";
import { CurrencyConverterPopover } from "@/components/CurrencyConverter";
import { FloatingTimerPill } from "@/components/FloatingTimerPill";
import { FloatingWorkoutPill } from "@/components/FloatingWorkoutPill";
import { NowPlayingPill } from "@/components/music/NowPlayingPill";
import { MusicDock } from "@/components/music/MusicDock";
import { FocusModeSwitcher } from "@/components/FocusModeSwitcher";
import { MobileBottomBar } from "@/components/MobileBottomBar";
import { QuickLogExpenseDialog } from "@/components/QuickLogExpenseDialog";
import { Sidebar } from "@/components/Sidebar";
import { SyncSettingsDialog } from "@/components/SyncSettingsDialog";
import type { UpcomingItem } from "@/lib/upcoming";
import type { TabId } from "@/types/workstation";

const FEED_MAX_AGE_MS = 30 * 60_000;

// Code-split heavy route modules so initial mobile PWA load stays snappy
const loadBudgetView = () => import("@/components/budget/BudgetView");
const BudgetView = lazy(() =>
  loadBudgetView().then((m) => ({ default: m.BudgetView })),
);
const loadWorkoutsView = () => import("@/components/workouts/WorkoutsView");
const WorkoutsView = lazy(() =>
  loadWorkoutsView().then((m) => ({ default: m.WorkoutsView })),
);
const loadTripsView = () => import("@/components/trip/TripsView");
const TripsView = lazy(() =>
  loadTripsView().then((m) => ({ default: m.TripsView })),
);
const loadGamesView = () => import("@/components/games/GamesView");
const GamesView = lazy(() => loadGamesView().then((m) => ({ default: m.GamesView })));
const loadPatterns = () => import("@/components/today/PatternsDialog");
const PatternsDialog = lazy(() => loadPatterns().then((m) => ({ default: m.PatternsDialog })));
const loadYearRecap = () => import("@/components/today/YearRecap");
const YearRecap = lazy(() => loadYearRecap().then((m) => ({ default: m.YearRecap })));
const loadAskClaude = () => import("@/components/AskClaudeDialog");
const AskClaudeDialog = lazy(() => loadAskClaude().then((m) => ({ default: m.AskClaudeDialog })));
const loadHubView = () => import("@/components/hub/HubView");
const HubView = lazy(() => loadHubView().then((m) => ({ default: m.HubView })));
const loadFlashcardsView = () => import("@/components/flashcards/FlashcardsView");
const FlashcardsView = lazy(() => loadFlashcardsView().then((m) => ({ default: m.FlashcardsView })));
const loadNotebooksView = () => import("@/components/notebooks/NotebooksView");
const NotebooksView = lazy(() => loadNotebooksView().then((m) => ({ default: m.NotebooksView })));
const loadRpgView = () => import("@/components/rpg/RpgView");
const RpgView = lazy(() => loadRpgView().then((m) => ({ default: m.RpgView })));
const loadShelfView = () => import("@/components/shelf/ShelfView");
const ShelfView = lazy(() => loadShelfView().then((m) => ({ default: m.ShelfView })));
const loadCardsView = () => import("@/components/cards/CardsView");
const CardsView = lazy(() =>
  loadCardsView().then((m) => ({ default: m.CardsView })),
);
const loadAnimeDialog = () => import("@/components/anime/AnimeDialog");
const AnimeDialog = lazy(() =>
  loadAnimeDialog().then((m) => ({ default: m.AnimeDialog })),
);
const loadMusicDialog = () => import("@/components/music/MusicDialog");
const MusicDialog = lazy(() =>
  loadMusicDialog().then((m) => ({ default: m.MusicDialog })),
);
const loadHabitDialog = () => import("@/components/habits/HabitDialog");
const HabitDialog = lazy(() =>
  loadHabitDialog().then((m) => ({ default: m.HabitDialog })),
);
const loadCountdownDialog = () =>
  import("@/components/countdowns/CountdownDialog");
const CountdownDialog = lazy(() =>
  loadCountdownDialog().then((m) => ({ default: m.CountdownDialog })),
);
const loadTodayView = () => import("@/components/today/TodayView");
const WhatsNewDialog = lazy(() =>
  import("@/components/WhatsNewDialog").then((m) => ({ default: m.WhatsNewDialog })),
);
const TodayView = lazy(() =>
  loadTodayView().then((m) => ({ default: m.TodayView })),
);
const loadModuleWorkspace = () =>
  import("@/components/workspace/ModuleWorkspace");
const ModuleWorkspace = lazy(() =>
  loadModuleWorkspace().then((m) => ({ default: m.ModuleWorkspace })),
);

function preloadViews() {
  for (const load of [
    loadTodayView,
    loadHubView,
    loadFlashcardsView,
    loadGamesView,
    loadYearRecap,
    loadPatterns,
    loadAskClaude,
    loadModuleWorkspace,
    loadBudgetView,
    loadWorkoutsView,
    loadTripsView,
    loadCardsView,
    loadShelfView,
    loadRpgView,
    loadNotebooksView,
    loadAnimeDialog,
    loadMusicDialog,
    loadHabitDialog,
    loadCountdownDialog,
  ]) {
    // Offline and not cached yet: the section reports it when opened
    load().catch(() => {});
  }
}

function TabFallback() {
  return (
    <div className="space-y-3">
      <Skeleton className="skeleton-shimmer h-36 w-full rounded-2xl border border-line/[0.06] bg-line/[0.03]" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Skeleton className="skeleton-shimmer h-44 rounded-2xl border border-line/[0.06] bg-line/[0.03]" />
        <Skeleton className="skeleton-shimmer h-44 rounded-2xl border border-line/[0.06] bg-line/[0.03]" />
      </div>
    </div>
  );
}

function Workstation() {
  const confirm = useConfirm();
  const { show: showToast } = useToast();
  const {
    hydrated,
    focusModes,
    activeFocusMode: savedFocusMode,
    activeTab,
    sidebarCollapsed,
    customizing,
    density,
    surface,
    accentPreset,
    soundEnabled,
    activityMap,
    dailyReflection,
    reflectionSavedAt,
    setActiveTab,
    setActiveFocusMode,
    toggleSidebar,
    setCustomizing,
    toggleCustomizing,
    setDensity,
    setSurface,
    setAccentPreset,
    toggleSound,
    bumpActivity,
    saveReflection,
    addWidget,
    removeWidget,
    moveWidget,
    cycleWidgetSize,
    resetCurrentLayout,
  } = useWorkstationState();

  // Filled in below, where the flashcards are known
  const focusedRef = useRef<(minutes: number, endedAt: number) => void>(() => {});
  const timer = useFocusTimer((minutes, endedAt) => {
    void bumpActivity(1, true);
    focusedRef.current(minutes, endedAt);
  });

  const budget = useBudgetState(() => {
    void bumpActivity(1, false);
  });

  const records = useModuleRecords(() => {
    void bumpActivity(1, false);
  });

  const workouts = useWorkoutTracker(() => {
    void bumpActivity(2, true);
  });

  const onTripActivity = useCallback(() => void bumpActivity(1, false), [bumpActivity]);
  const trips = useTrips(onTripActivity);
  const currentTrip = trips.active.trip;

  const shopping = useShopping();
  const shelf = useShelf(() => {
    void bumpActivity(1, false);
  });
  const shifts = useShifts();
  const dayHours = useDayHours();
  const studiedRef = useRef<(sessionId: string, cards: number) => void>(() => {});
  const studyingRef = useRef("");
  const flashcards = useFlashcards((sessionId, cards) => {
    if (studyingRef.current !== sessionId) void bumpActivity(1, false);
    studyingRef.current = sessionId;
    studiedRef.current(sessionId, cards);
  });
  const practice = usePractice(flashcards.progress.cards, flashcards.settled);
  useEffect(() => {
    focusedRef.current = practice.focused;
    studiedRef.current = practice.studied;
  }, [practice.focused, practice.studied]);
  const today = useTodayKey();
  const dueCards = useMemo(
    () => ({
      ...reviewSummary(flashcards.sets, flashcards.progress, records.byCollection.planner, today),
      any: flashcards.sets.length > 0,
    }),
    [flashcards.sets, flashcards.progress, records.byCollection.planner, today],
  );

  const cardCollection = useCardCollection(() => {
    void bumpActivity(1, false);
  });

  const hub = useHub();
  const games = useGames(() => {
    void bumpActivity(1, false);
  });
  const [recapOpen, setRecapOpen] = useState(false);
  const [patternsOpen, setPatternsOpen] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const anime = useAnimeShows();
  const [animeOpen, setAnimeOpen] = useState(false);
  const music = useMusic();
  const [musicOpen, setMusicOpen] = useState(false);
  const focusSound = useFocusSound(timer.running);
  const habits = useHabits(() => {
    void bumpActivity(1, false);
  });
  /** Null closes the dialog, an empty id adds a new habit */
  const [habitOpen, setHabitOpen] = useState<string | null>(null);
  const editHabit = (habit: Habit | null) => setHabitOpen(habit?.id ?? "");
  const countdowns = useCountdowns();
  const moods = useMoods();
  const [countdownsOpen, setCountdownsOpen] = useState(false);
  const tripStart = tripDates(currentTrip.state.days).start;
  const tripCountdown = tripStart
    ? [{ id: "trip", title: currentTrip.state.tripName, date: tripStart, yearly: false }]
    : [];

  const quickAdd = useQuickAdd(budget, records, currentTrip);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [quickExpenseOpen, setQuickExpenseOpen] = useState(false);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [animeItems, setAnimeItems] = useState<AnimeAiringItem[]>([]);

  const [feedErrors, setFeedErrors] = useState({
    weather: false,
    anime: false,
  });
  const mainRef = useRef<HTMLElement | null>(null);
  const feedsLoadedAtRef = useRef(0);
  const { syncRates } = trips;

  const reloadLiveFeeds = useCallback(() => {
    feedsLoadedAtRef.current = Date.now();
    const setFailed = (feed: "weather" | "anime", failed: boolean) =>
      setFeedErrors((prev) => ({ ...prev, [feed]: failed }));

    fetchLiveWeather().then(
      (data) => {
        setWeather(data);
        setFailed("weather", false);
      },
      () => setFailed("weather", true),
    );
    fetchUpcomingAnime(6).then(
      (items) => {
        setAnimeItems(items);
        setFailed("anime", false);
      },
      () => setFailed("anime", true),
    );
    void refreshFxIfStale().then(syncRates);
  }, [syncRates]);

  useEffect(() => {
    // Hydrate cached Weather + Anime immediately, then refresh live APIs
    void (async () => {
      const [cachedW, cachedA] = await Promise.all([
        loadCachedWeather(),
        loadCachedAnime(),
      ]);
      if (cachedW) setWeather(cachedW);
      if (cachedA.length > 0) setAnimeItems(cachedA);
      try {
        if (await completeSpotifySignIn()) {
          showToast({ message: "Spotify connected", durationMs: 6_000 });
        }
      } catch (err) {
        console.warn("[spotify] Sign-in could not be completed:", err);
        showToast({
          message: "Spotify isn’t connected",
          detail: err instanceof Error ? err.message : undefined,
        });
      }
      try {
        if (await completeDropboxPkceIfPresent()) {
          void syncNow();
          showToast({ message: "Dropbox connected", detail: "Your data is syncing", durationMs: 6_000 });
        }
      } catch (err) {
        console.warn("[dropbox] Sign-in could not be completed:", err);
        showToast({
          message: "Dropbox isn’t connected",
          detail: err instanceof Error ? err.message : undefined,
        });
      }
      reloadLiveFeeds();
    })();
  }, [reloadLiveFeeds, showToast]);

  const logPage = useCallback(() => void bumpActivity(1, false), [bumpActivity]);
  const notebooks = useNotebooks(hub.classes, logPage);
  const rpgFile = useRpgFile();

  // Syncing before starter data is in place would mistake it for real edits
  const dataReady =
    hydrated &&
    budget.settled &&
    records.settled &&
    workouts.settled &&
    trips.settled &&
    shopping.settled &&
    shelf.settled &&
    shifts.settled &&
    dayHours.settled &&
    flashcards.settled &&
    cardCollection.settled &&
    hub.settled &&
    games.settled &&
    anime.settled &&
    music.settled &&
    habits.settled &&
    countdowns.settled &&
    moods.settled &&
    practice.settled &&
    notebooks.settled &&
    rpgFile.settled;
  useEffect(() => (dataReady ? startAutoSync() : undefined), [dataReady]);

  const rpg = useRpg(
    rpgFile,
    {
      workouts: workouts.state.history,
      sessions: practice.sessions,
      habits: habits.habits,
      tasks: records.byCollection.planner,
      trips: trips.open.map((t) => t.trip.state),
      budget: budget.state,
      hasCards: flashcards.sets.length > 0,
    },
    dataReady,
  );
  const activeFocusMode = useMemo(
    () =>
      rpg.off
        ? {
            ...savedFocusMode,
            visibleTabs: savedFocusMode.visibleTabs.filter((t) => t !== "rpg"),
            layout: savedFocusMode.layout.filter((w) => w.type !== "rpg"),
          }
        : savedFocusMode,
    [rpg.off, savedFocusMode],
  );
  // It can be turned off on another device while it's open here
  useEffect(() => {
    if (dataReady && rpg.off && activeTab === "rpg") setActiveTab("homescreen");
  }, [dataReady, rpg.off, activeTab, setActiveTab]);
  const allTabs = TAB_ORDER.filter((t) => !rpg.off || t !== "rpg");
  const allWidgets = WIDGET_LIST.filter((w) => !rpg.off || w.type !== "rpg");

  // On a travel day the app opens on the trip
  const tripOpenedRef = useRef(false);
  useEffect(() => {
    if (!dataReady || tripOpenedRef.current) return;
    tripOpenedRef.current = true;
    const status = getCurrentTripStatus(currentTrip.state.days);
    if (
      status?.phase === "during" &&
      activeFocusMode.visibleTabs.includes("japan")
    ) {
      setActiveTab("japan");
    }
  }, [dataReady, currentTrip.state.days, activeFocusMode, setActiveTab]);

  useEffect(
    () =>
      watchForUpdates(() =>
        showToast({
          key: "update",
          message: "New version ready",
          action: { label: "Reload", run: () => window.location.reload() },
        }),
      ),
    [showToast],
  );

  // An installed app can stay open for days, so refresh when it comes back
  useEffect(() => {
    const refreshIfStale = () => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - feedsLoadedAtRef.current > FEED_MAX_AGE_MS
      ) {
        reloadLiveFeeds();
      }
    };
    window.addEventListener("online", reloadLiveFeeds);
    document.addEventListener("visibilitychange", refreshIfStale);
    return () => {
      window.removeEventListener("online", reloadLiveFeeds);
      document.removeEventListener("visibilitychange", refreshIfStale);
    };
  }, [reloadLiveFeeds]);

  const handleSelectTab = useCallback(
    (tab: TabId) => {
      setActiveTab(tab);
      mainRef.current?.scrollTo({ top: 0 });
      if (tab !== "homescreen") setCustomizing(false);
    },
    [setActiveTab, setCustomizing],
  );

  const [openRequest, setOpenRequest] = useState<{ tab: TabId; id: string } | null>(null);
  const clearOpenRequest = useCallback(() => setOpenRequest(null), []);
  function openItem(tab: "planner" | "journal", id: string) {
    handleSelectTab(tab);
    setOpenRequest({ tab, id });
  }
  const openTask = (id: string) => openItem("planner", id);
  /** A set, a card, a folder, or today's review */
  function openFlashcards(id?: string) {
    handleSelectTab("flashcards");
    if (id) setOpenRequest({ tab: "flashcards", id });
  }

  /** A class, a page, or all notebooks */
  function openNotebook(id?: string) {
    handleSelectTab("notebooks");
    if (id) setOpenRequest({ tab: "notebooks", id });
  }

  function openShifts() {
    handleSelectTab("budget");
    setOpenRequest({ tab: "budget", id: "shifts" });
  }

  function openUpcoming({ id, kind }: UpcomingItem) {
    if (kind === "task") return openTask(id.slice("task-".length));
    if (kind === "date") return setCountdownsOpen(true);
    openShifts();
  }

  function startStudying(minutes: number, course?: HubClass) {
    timer.start(minutes);
    const folder = course && flashcards.folders.find((f) => f.classId === course.id);
    if (folder) openFlashcards(folder.id);
    showToast({
      key: "study",
      message: `Timer started for ${formatLength(minutes)}`,
      detail: course && !folder ? `There's no flashcards folder for ${course.name} yet.` : undefined,
      durationMs: 6_000,
    });
  }
  /** Goes on with the one that's open, or starts the one that is next */
  function startWorkout() {
    const next = suggestWorkout(workouts.state.templates, workouts.state.history);
    if (!workouts.state.activeSession && next) workouts.startTemplate(next);
    handleSelectTab("workouts");
  }

  const search = (text: string) =>
    searchAll(text, {
      tasks: records.byCollection.planner,
      journal: records.byCollection.journal,
      cards: cardCollection.cards,
      expenses: budget.state.expenses,
      trip: currentTrip.state,
      shopping: shoppingFor(shopping.items, trips.active.entry.id),
      shelf: shelf.state,
      flashcards: flashcards.sets,
      pages: notebooks.pages,
      books: new Map(notebooks.books.map((b) => [b.id, b.name])),
      shows: anime.shows,
      habits: habits.habits,
      hub,
      games: games.games,
    });
  function openFound({ kind, id, date, url }: Found) {
    switch (kind) {
      case "link":
        window.open(url, "_blank", "noopener,noreferrer");
        return;
      case "class":
      case "wish":
        return handleSelectTab("hub");
      case "game":
        return handleSelectTab("games");
      case "task":
        return openItem("planner", id);
      case "journal":
        return openItem("journal", id);
      case "card":
        return handleSelectTab("cards");
      case "expense":
        if (date) budget.selectMonth(date.slice(0, 7) as MonthKey);
        return handleSelectTab("budget");
      case "stop":
      case "booking":
      case "buy":
        trips.show(null);
        handleSelectTab("japan");
        return setOpenRequest({ tab: "japan", id: kind === "buy" ? id : "" });
      case "manga":
      case "merch":
        handleSelectTab("shelf");
        return setOpenRequest({ tab: "shelf", id });
      case "flashcards":
      case "flashcard":
        return openFlashcards(id);
      case "page":
        return openNotebook(id);
      case "show":
        return setAnimeOpen(true);
      case "habit":
        return setHabitOpen(id);
    }
  }
  useReminders(records.byCollection.planner, dataReady, openTask);

  /** The converter hangs off the banner, so bring the banner into view first */
  function openCurrency() {
    mainRef.current?.scrollTo({ top: 0 });
    setCurrencyOpen(true);
  }

  async function handleResetLayout() {
    const ok = await confirm({
      title: `Reset the ${activeFocusMode.label} layout?`,
      description:
        "Your widgets for this Focus Mode go back to the starter layout.",
      confirmLabel: "Reset layout",
    });
    if (ok) resetCurrentLayout();
  }

  // Global Cmd+K / Ctrl+K shortcut for Command Palette
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((open) => !open);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useTheme(surface, hydrated);
  const whatsNew = useWhatsNew(dataReady);
  const openBackups = useCallback(() => setSyncOpen(true), []);
  useBackupNotices(dataReady, openBackups);

  // Fetch the other sections while idle, so switching doesn't show a skeleton
  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(preloadViews, 1_500);
    return () => window.clearTimeout(timer);
  }, [hydrated]);

  const tabDef = TABS[activeTab];
  useEffect(() => {
    document.title =
      activeTab === "homescreen"
        ? "Workstation"
        : `${tabDef.label} · Workstation`;
  }, [activeTab, tabDef.label]);

  // The purple theme is purple all over, unless another color was picked
  const presetId = accentPreset === "auto" && surface === "violet" ? "violet" : accentPreset;
  const customPreset = ACCENT_PRESETS.find((p) => p.id === presetId);
  const activeAccent =
    customPreset?.hex ??
    (activeTab === "homescreen" ? activeFocusMode.accent : tabDef.accent);

  // Keep dynamic brand CSS variables distinct from shadcn neutral --accent
  useEffect(() => {
    document.documentElement.style.setProperty(
      "--ws-accent-base",
      activeAccent,
    );
  }, [activeAccent]);

  const hasTimerWidgetOnHome =
    activeTab === "homescreen" &&
    activeFocusMode.layout.some((w) => w.type === "focus-timer");
  const hasSpotifyOnHome =
    activeTab === "homescreen" &&
    activeFocusMode.layout.some((w) => w.type === "spotify");
  const showFloatingTimer =
    (timer.running || timer.isDirty) && !hasTimerWidgetOnHome;
  const showFloatingWorkout =
    Boolean(workouts.state.activeSession) && activeTab !== "workouts";

  const modeSwitcher = (
    <FocusModeSwitcher
      modes={focusModes}
      activeModeId={activeFocusMode.id}
      onSelect={setActiveFocusMode}
    />
  );

  return (
    <div className="flex h-dvh w-full overflow-hidden text-ink">
      <Sidebar
        activeTab={activeTab}
        tabs={allTabs}
        activeFocusMode={activeFocusMode}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        onSelectTab={handleSelectTab}
        onToggleCollapse={toggleSidebar}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onOpenCommand={() => setCommandOpen(true)}
        onOpenSync={() => setSyncOpen(true)}
        onOpenWhatsNew={whatsNew.openIt}
      />

      <main
        ref={mainRef}
        className="relative min-w-0 flex-1 overflow-y-auto"
        style={{ backgroundColor: "var(--bg-canvas)" }}
      >
        <CoverBanner
          tab={tabDef}
          accent={activeAccent}
          topRight={
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCommandOpen(true)}
                aria-label="Search and commands"
                className="h-8 gap-1.5 rounded-full border-line/[0.1] bg-canvas/60 px-2.5 text-[11px] font-medium text-ink-soft backdrop-blur-md hover:bg-raised hover:text-ink"
              >
                <Search className="h-3 w-3" />
                <span className="hidden sm:inline">Search</span>
                <kbd aria-hidden className="hidden rounded border border-line/[0.1] bg-line/[0.04] px-1 font-mono text-[11px] sm:inline">
                  {COMMAND_KEY_LABEL}
                </kbd>
              </Button>
              <CurrencyConverterPopover
                open={currencyOpen}
                onOpenChange={setCurrencyOpen}
                onRatesUpdated={syncRates}
                onLogExpenseToBudget={({ amount, merchant, date }) => {
                  budget.addExpense({
                    amount,
                    merchant,
                    categoryId: budget.state.categories[0]?.id ?? "general",
                    date,
                  });
                }}
              />
              <AppearancePopover
                accentPreset={accentPreset}
                density={density}
                surface={surface}
                soundEnabled={soundEnabled}
                rpgOn={!rpg.off}
                onToggleRpg={() => rpg.setOff(!rpg.off)}
                onSetAccentPreset={setAccentPreset}
                onSetDensity={setDensity}
                onSetSurface={setSurface}
                onToggleSound={toggleSound}
              />
            </>
          }
          actions={modeSwitcher}
        />

        <div
          className={`mx-auto max-w-[1400px] px-4 pt-1 sm:px-7 md:pt-6 lg:px-10 ${
            music.docked
              ? "pb-[calc(14rem+var(--home-line))] md:pb-40"
              : "pb-[calc(8.5rem+var(--home-line))] md:pb-20"
          }`}
        >
          <SectionBoundary section={activeTab}>
          <Suspense fallback={<TabFallback />}>
            <AnimatePresence mode="wait">
              {!hydrated ? (
                <motion.div
                  key="hydrating"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4"
                >
                  {[2, 1, 1, 2, 2].map((span, idx) => (
                    <Skeleton
                      key={idx}
                      className={`skeleton-shimmer h-[156px] rounded-2xl border border-line/[0.06] bg-line/[0.03] ${
                        span === 2 ? "sm:col-span-2" : "col-span-1"
                      }`}
                    />
                  ))}
                </motion.div>
              ) : activeTab === "homescreen" ? (
                <motion.div
                  key={`homescreen-${activeFocusMode.id}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, transition: { duration: 0.1 } }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                >
                  <BentoGrid
                    modeSwitcher={modeSwitcher}
                    focusMode={activeFocusMode}
                    customizing={customizing}
                    widgets={allWidgets}
                    density={density}
                    live={{
                      timer,
                      activityMap,
                      onCheckIn: () => void bumpActivity(1, true),
                      dailyReflection,
                      reflectionSavedAt,
                      onSaveReflection: (text) => void saveReflection(text),
                      budgetMetrics: budget.currentMonthMetrics,
                      onOpenBudget: () => handleSelectTab("budget"),
                      plannerItems: records.byCollection.planner,
                      onOpenPlanner: () => handleSelectTab("planner"),
                      onOpenWorkouts: () => handleSelectTab("workouts"),
                      overallRank: workouts.overallRank,
                      workoutsLast7Days: workouts.workoutsLast7Days,
                      hasActiveWorkout: Boolean(workouts.state.activeSession),
                      weather,
                      animeItems,
                      anime,
                      onOpenAnime: () => setAnimeOpen(true),
                      music,
                      onOpenMusic: () => setMusicOpen(true),
                      focusSound,
                      habits,
                      onEditHabit: editHabit,
                      countdowns: [...countdowns.items, ...tripCountdown],
                      onOpenCountdowns: () => setCountdownsOpen(true),
                      shifts: shifts.state,
                      onOpenShifts: openShifts,
                      onOpenUpcoming: openUpcoming,
                      games,
                      onOpenGames: () => handleSelectTab("games"),
                      dueCards,
                      onOpenFlashcards: openFlashcards,
                      rpg,
                      onOpenRpg: () => handleSelectTab("rpg"),
                      links: hub.links,
                      onOpenHub: () => handleSelectTab("hub"),
                      cardCollection,
                      onOpenCards: () => handleSelectTab("cards"),
                      feedErrors,
                      onCaptureNote: records.captureNote,
                      onOpenSync: () => setSyncOpen(true),
                    }}
                    onToggleCustomize={toggleCustomizing}
                    onAddWidget={addWidget}
                    onRemoveWidget={removeWidget}
                    onMoveWidget={moveWidget}
                    onCycleSize={cycleWidgetSize}
                    onResetLayout={() => void handleResetLayout()}
                  />
                </motion.div>
              ) : activeTab === "today" ? (
                <TodayView
                  key="today"
                  tasks={records.byCollection.planner}
                  journal={records.byCollection.journal}
                  budget={budget.state}
                  metrics={budget.currentMonthMetrics}
                  workouts={workouts.state}
                  trip={currentTrip.state}
                  activity={activityMap}
                  onToggleTask={(task) => {
                    const finished = task.status === "Done";
                    records.updateItem("planner", task.id, {
                      status: finished ? "To Do" : "Done",
                    });
                    if (!finished) void bumpActivity(1, false);
                  }}
                  onOpenTask={openTask}
                  onPlanDay={() => openTask(DAY_VIEW)}
                  onAskClaude={() => setAskOpen(true)}
                  onQuickAdd={() => setCommandOpen(true)}
                  onStartWorkout={(template) => {
                    workouts.startTemplate(template);
                    handleSelectTab("workouts");
                  }}
                  onOpenTab={handleSelectTab}
                  habits={habits}
                  onEditHabit={editHabit}
                  classes={hub.classes}
                  onOpenRecap={() => setRecapOpen(true)}
                  moods={moods}
                  onOpenPatterns={() => setPatternsOpen(true)}
                  dueCards={dueCards}
                  onOpenNotebook={openNotebook}
                  onOpenFlashcards={openFlashcards}
                  cards={cardCollection}
                  anime={anime}
                  onOpenAnime={() => setAnimeOpen(true)}
                />
              ) : activeTab === "budget" ? (
                <BudgetView
                  key="budget"
                  openShifts={openRequest?.tab === "budget"}
                  onOpened={clearOpenRequest}
                  budget={budget.state}
                  shifts={shifts}
                  onTakeShiftIncome={budget.takeShiftIncome}
                  metrics={budget.metrics}
                  categories={budget.state.categories}
                  expenses={budget.state.expenses}
                  recurringBills={budget.state.recurringBills}
                  selectedMonth={budget.selectedMonth}
                  currentMonthKey={budget.currentMonthKey}
                  onPrevMonth={budget.prevMonth}
                  onNextMonth={budget.nextMonth}
                  onGoToCurrentMonth={budget.goToCurrentMonth}
                  onUpdateIncome={(amt) => budget.setMonthIncome(amt)}
                  onAddExpense={budget.addExpense}
                  onImportExpenses={budget.importExpenses}
                  onSelectMonth={budget.selectMonth}
                  onDeleteExpense={budget.deleteExpense}
                  onUpdateCategoryLimit={budget.updateCategoryLimit}
                  onAddCategory={budget.addCategory}
                  onDeleteCategory={budget.deleteCategory}
                  onToggleBill={budget.toggleBillActive}
                  onPayBill={budget.toggleBillPaid}
                  onAddBill={budget.addBill}
                  onUpdateBill={budget.updateBill}
                  onDeleteBill={budget.deleteBill}
                  onClearMonthExpenses={budget.clearMonthExpenses}
                  onOpenCurrency={openCurrency}
                  goals={budget.state.goals ?? []}
                  onAddGoal={budget.addGoal}
                  onSaveToGoal={budget.saveToGoal}
                  onDeleteGoal={budget.deleteGoal}
                />
              ) : activeTab === "workouts" ? (
                <WorkoutsView key="workouts" tracker={workouts} />
              ) : activeTab === "japan" ? (
                <TripsView
                  key="japan"
                  trips={trips}
                  shopping={shopping}
                  shelf={shelf}
                  tasks={records.byCollection.planner}
                  onImportTasks={records.importTripTasks}
                  openRequest={openRequest?.tab === "japan" ? openRequest.id : null}
                  onOpenHandled={clearOpenRequest}
                />
              ) : activeTab === "hub" ? (
                <HubView
                  key="hub"
                  hub={hub}
                  tasks={records.byCollection.planner}
                  goals={budget.state.goals ?? []}
                  ideas={[...anime.shows, ...games.games.map((g) => ({ title: g.title, image: g.steamId ? coverUrl(g.steamId) : g.image }))]}
                  player={games.player}
                  onImportDue={records.importDueItems}
                  onOpenTask={openTask}
                  onSaveFor={budget.addGoal}
                  folders={flashcards.folders}
                  onOpenFlashcards={openFlashcards}
                  onOpenNotebook={openNotebook}
                />
              ) : activeTab === "flashcards" ? (
                <FlashcardsView
                  key="flashcards"
                  flashcards={flashcards}
                  classes={hub.classes}
                  tasks={records.byCollection.planner}
                  due={dueCards}
                  openRequest={openRequest?.tab === "flashcards" ? openRequest.id : null}
                  onOpenHandled={clearOpenRequest}
                />
              ) : activeTab === "notebooks" ? (
                <NotebooksView
                  key="notebooks"
                  notebooks={notebooks}
                  flashcards={flashcards}
                  onOpenHub={() => handleSelectTab("hub")}
                  openRequest={openRequest?.tab === "notebooks" ? openRequest.id : null}
                  onOpenHandled={clearOpenRequest}
                />
              ) : activeTab === "rpg" ? (
                <RpgView key="rpg" rpg={rpg} />
              ) : activeTab === "games" ? (
                <GamesView key="games" games={games} />
              ) : activeTab === "shelf" ? (
                <ShelfView
                  key="shelf"
                  shelf={shelf}
                  openRequest={openRequest?.tab === "shelf" ? openRequest.id : null}
                  onOpenHandled={clearOpenRequest}
                />
              ) : activeTab === "cards" ? (
                <CardsView key="cards" collection={cardCollection} />
              ) : (
                <ModuleWorkspace
                  key={activeTab}
                  collection={activeTab}
                  items={records.byCollection[activeTab]}
                  day={
                    activeTab === "planner"
                      ? {
                          classes: hub.classes,
                          shifts: shifts.state,
                          dayHours,
                          onStudy: startStudying,
                          onWorkout: startWorkout,
                        }
                      : undefined
                  }
                  openRequest={openRequest?.tab === activeTab ? openRequest.id : null}
                  onOpenHandled={clearOpenRequest}
                  onCreateItem={(overrides) =>
                    records.createItem(activeTab, overrides)
                  }
                  onUpdateItem={(id, patch) =>
                    records.updateItem(activeTab, id, patch)
                  }
                  onCycleStatus={(id) => records.cycleStatus(activeTab, id)}
                  onDeleteItem={(id) => records.deleteItem(activeTab, id)}
                  onSaveNote={(item, markdown, plainText) =>
                    records.saveNoteContent(
                      activeTab,
                      item,
                      markdown,
                      plainText,
                    )
                  }
                />
              )}
            </AnimatePresence>
          </Suspense>
          </SectionBoundary>
        </div>
      </main>

      <MobileBottomBar
        activeTab={activeTab}
        visibleTabs={activeFocusMode.visibleTabs}
        onSelectTab={handleSelectTab}
        onOpenMenu={() => setMobileMenuOpen(true)}
      />

      {/* One stack for both pills, clear of the mobile bottom bar */}
      <div className="pointer-events-none fixed right-4 bottom-[calc(4.5rem+var(--home-line))] z-30 flex flex-col items-end gap-2 *:pointer-events-auto md:right-5 md:bottom-5">
        <FloatingWorkoutPill
          visible={showFloatingWorkout}
          session={workouts.state.activeSession}
          restEndsAt={workouts.restEndsAt}
          onTogglePause={workouts.togglePauseTimer}
          onOpenWorkouts={() => handleSelectTab("workouts")}
        />

        <FloatingTimerPill
          visible={showFloatingTimer}
          timer={timer}
          onFocusHome={() => handleSelectTab("homescreen")}
        />

        <NowPlayingPill
          visible={
            hydrated && music.connected && !music.docked && !hasSpotifyOnHome
          }
          onOpen={() => handleSelectTab("homescreen")}
        />

        {music.docked && (
          <MusicDock music={music.docked} onClose={music.closeDock} />
        )}
      </div>

      {trips.slots}
      <LevelUp news={rpg.news} onClose={rpg.closeNews} />

      <CommandPalette
        tripCurrency={placeOf(currentTrip.state).currency}
        open={commandOpen}
        onOpenChange={setCommandOpen}
        focusModes={focusModes}
        activeFocusMode={activeFocusMode}
        activeTab={activeTab}
        tabs={allTabs}
        widgets={allWidgets}
        customizing={customizing}
        density={density}
        soundEnabled={soundEnabled}
        timerRunning={timer.running}
        accentPreset={accentPreset}
        onSelectTab={handleSelectTab}
        onSelectFocusMode={setActiveFocusMode}
        onToggleCustomize={toggleCustomizing}
        onToggleTimer={timer.toggle}
        onToggleSidebar={toggleSidebar}
        onToggleSound={toggleSound}
        onSetDensity={setDensity}
        onSetAccentPreset={setAccentPreset}
        onAddWidget={addWidget}
        onCheckIn={() => void bumpActivity(1, true)}
        onResetLayout={() => void handleResetLayout()}
        onOpenCurrency={openCurrency}
        onOpenPatterns={() => setPatternsOpen(true)}
        onOpenSync={() => setSyncOpen(true)}
        onOpenWhatsNew={whatsNew.openIt}
        onAskClaude={() => setAskOpen(true)}
        onOpenQuickExpense={() => setQuickExpenseOpen(true)}
        onOpenShifts={openShifts}
        onQuickAdd={quickAdd.add}
        expenseCategoryOf={quickAdd.categoryOf}
        search={search}
        onOpenFound={openFound}
      />

      <QuickLogExpenseDialog
        open={quickExpenseOpen}
        onOpenChange={setQuickExpenseOpen}
        categories={budget.state.categories}
        onLogExpense={budget.addExpense}
      />

      <Suspense fallback={null}>
        {whatsNew.open && <WhatsNewDialog onClose={whatsNew.close} />}
        {askOpen && (
          <AskClaudeDialog
            data={{
              tasks: records.byCollection.planner,
              journal: records.byCollection.journal,
              shifts: shifts.state,
              workouts: workouts.state,
              habits: habits.habits,
              trip: currentTrip.state,
              classes: hub.classes,
              folders: flashcards.folders,
              sets: flashcards.sets,
              budget: { metrics: budget.currentMonthMetrics, bills: budget.state.recurringBills },
              wifi: hub.wifi ?? [],
            }}
            onClose={() => setAskOpen(false)}
          />
        )}
        {patternsOpen && (
          <PatternsDialog
            data={{
              workouts: workouts.state.history,
              sessions: practice.sessions,
              habits: habits.habits,
              expenses: budget.state.expenses,
              shifts: shifts.state,
              moods: moods.days,
              tripDays: trips.open.flatMap((t) => t.trip.state.days.map((d) => d.date)),
            }}
            onClose={() => setPatternsOpen(false)}
          />
        )}
        {recapOpen && (
          <YearRecap
            data={{
              tasks: records.byCollection.planner,
              journal: records.byCollection.journal,
              expenses: budget.state.expenses,
              categories: budget.state.categories,
              history: workouts.state.history,
              habits: habits.habits,
              activity: activityMap,
              games: games.games,
              matches: games.deadlock.data?.matches ?? [],
              heroes: games.deadlock.assets?.heroes ?? {},
              cards: cardCollection.cards,
            }}
            onClose={() => setRecapOpen(false)}
          />
        )}
        {animeOpen && (
          <AnimeDialog anime={anime} onClose={() => setAnimeOpen(false)} />
        )}
        {musicOpen && (
          <MusicDialog music={music} onClose={() => setMusicOpen(false)} />
        )}
        {habitOpen !== null && (
          <HabitDialog
            habits={habits}
            habitId={habitOpen || null}
            onClose={() => setHabitOpen(null)}
          />
        )}
        {countdownsOpen && (
          <CountdownDialog
            countdowns={countdowns}
            automatic={tripCountdown}
            onClose={() => setCountdownsOpen(false)}
          />
        )}
      </Suspense>

      <SyncSettingsDialog
        open={syncOpen}
        onOpenChange={setSyncOpen}
        onWeatherCityChanged={reloadLiveFeeds}
        onOpenWhatsNew={() => {
          setSyncOpen(false);
          whatsNew.openIt();
        }}
      />
    </div>
  );
}

function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ConfirmProvider>
        <ToastProvider>
          <Workstation />
        </ToastProvider>
      </ConfirmProvider>
    </MotionConfig>
  );
}

export default App;
