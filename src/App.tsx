import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useState,
  type CSSProperties,
} from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { Search } from "lucide-react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { TABS } from "@/config/tabs";
import { ACCENT_PRESETS } from "@/config/widgets";
import { completeDropboxPkceIfPresent } from "@/lib/dropbox";
import {
  fetchLiveWeather,
  fetchUpcomingAnime,
  loadCachedAnime,
  loadCachedWeather,
  refreshFxIfStale,
  type AnimeAiringItem,
  type WeatherData,
} from "@/lib/liveApis";
import { useBudgetState } from "@/hooks/useBudgetState";
import { useFocusTimer } from "@/hooks/useFocusTimer";
import { useJapanTrip } from "@/hooks/useJapanTrip";
import { useModuleRecords } from "@/hooks/useModuleRecords";
import { useWorkoutTracker } from "@/hooks/useWorkoutTracker";
import { useWorkstationState } from "@/hooks/useWorkstationState";
import { AppearancePopover } from "@/components/AppearancePopover";
import { BentoGrid } from "@/components/BentoGrid";
import { CommandPalette } from "@/components/CommandPalette";
import { CoverBanner } from "@/components/CoverBanner";
import { CurrencyConverterPopover } from "@/components/CurrencyConverter";
import { FloatingTimerPill } from "@/components/FloatingTimerPill";
import { FloatingWorkoutPill } from "@/components/FloatingWorkoutPill";
import { FocusModeSwitcher } from "@/components/FocusModeSwitcher";
import { MobileBottomBar } from "@/components/MobileBottomBar";
import { QuickLogExpenseDialog } from "@/components/QuickLogExpenseDialog";
import { Sidebar } from "@/components/Sidebar";
import { SyncSettingsDialog } from "@/components/SyncSettingsDialog";

// Code-split heavy route modules so initial mobile PWA load stays snappy
const BudgetView = lazy(() =>
  import("@/components/budget/BudgetView").then((m) => ({
    default: m.BudgetView,
  })),
);
const WorkoutsView = lazy(() =>
  import("@/components/workouts/WorkoutsView").then((m) => ({
    default: m.WorkoutsView,
  })),
);
const JapanTripView = lazy(() =>
  import("@/components/trip/JapanTripView").then((m) => ({
    default: m.JapanTripView,
  })),
);
const ModuleWorkspace = lazy(() =>
  import("@/components/workspace/ModuleWorkspace").then((m) => ({
    default: m.ModuleWorkspace,
  })),
);

function TabFallback() {
  return (
    <div className="space-y-3">
      <Skeleton className="skeleton-shimmer h-36 w-full rounded-2xl border border-white/[0.06] bg-white/[0.03]" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Skeleton className="skeleton-shimmer h-44 rounded-2xl border border-white/[0.06] bg-white/[0.03]" />
        <Skeleton className="skeleton-shimmer h-44 rounded-2xl border border-white/[0.06] bg-white/[0.03]" />
      </div>
    </div>
  );
}

function App() {
  const {
    hydrated,
    focusModes,
    activeFocusMode,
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

  const timer = useFocusTimer(() => {
    void bumpActivity(1, true);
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

  const japanTrip = useJapanTrip(() => {
    void bumpActivity(1, false);
  });

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [quickExpenseOpen, setQuickExpenseOpen] = useState(false);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [animeItems, setAnimeItems] = useState<AnimeAiringItem[]>([]);

  const reloadLiveFeeds = useCallback(() => {
    void fetchLiveWeather()
      .then((data) => setWeather(data))
      .catch(() => {});
    void fetchUpcomingAnime(6)
      .then((items) => setAnimeItems(items))
      .catch(() => {});
    void refreshFxIfStale();
  }, []);

  useEffect(() => {
    // Hydrate cached Weather + Anime immediately, then refresh live APIs
    void (async () => {
      const [cachedW, cachedA] = await Promise.all([
        loadCachedWeather(),
        loadCachedAnime(),
      ]);
      if (cachedW) setWeather(cachedW);
      if (cachedA.length > 0) setAnimeItems(cachedA);
      await completeDropboxPkceIfPresent();
      reloadLiveFeeds();
    })();
  }, [reloadLiveFeeds]);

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

  // Apply surface preset attribute (charcoal / obsidian)
  useEffect(() => {
    document.documentElement.dataset.surface = surface;
  }, [surface]);

  const tabDef = TABS[activeTab];
  const customPreset = ACCENT_PRESETS.find((p) => p.id === accentPreset);
  const activeAccent =
    customPreset?.hex ??
    (activeTab === "homescreen" ? activeFocusMode.accent : tabDef.accent);
  const activeAccentSoft =
    customPreset?.soft ??
    (activeTab === "homescreen"
      ? activeFocusMode.accentSoft
      : tabDef.accentSoft);

  // Keep dynamic brand CSS variables distinct from shadcn neutral --accent
  useEffect(() => {
    document.documentElement.style.setProperty("--ws-accent", activeAccent);
    document.documentElement.style.setProperty(
      "--ws-accent-soft",
      activeAccentSoft,
    );
  }, [activeAccent, activeAccentSoft]);

  const themeVars = {
    "--ws-accent": activeAccent,
    "--ws-accent-soft": activeAccentSoft,
  } as CSSProperties;

  const hasTimerWidgetOnHome =
    activeTab === "homescreen" &&
    activeFocusMode.layout.some((w) => w.type === "focus-timer");
  const showFloatingTimer =
    (timer.running || timer.isDirty) && !hasTimerWidgetOnHome;
  const showFloatingWorkout =
    Boolean(workouts.state.activeSession) && activeTab !== "workouts";

  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider delayDuration={250}>
        <div
          style={themeVars}
          className="flex h-screen w-full overflow-hidden text-[#ececea]"
        >
          <Sidebar
            activeTab={activeTab}
            activeFocusMode={activeFocusMode}
            collapsed={sidebarCollapsed}
            mobileOpen={mobileMenuOpen}
            onSelectTab={(tab) => {
              setActiveTab(tab);
              if (tab !== "homescreen" && customizing) {
                setCustomizing(false);
              }
            }}
            onToggleCollapse={toggleSidebar}
            onCloseMobile={() => setMobileMenuOpen(false)}
            onOpenCommand={() => setCommandOpen(true)}
            onOpenSync={() => setSyncOpen(true)}
          />

          <main
            className="relative flex-1 overflow-y-auto"
            style={{ backgroundColor: "var(--bg-canvas)" }}
          >
            <CoverBanner
              tab={tabDef}
              accent={activeAccent}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
              topRight={
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCommandOpen(true)}
                    aria-label="Open command palette"
                    className="h-8 gap-1.5 rounded-full border-white/[0.1] bg-[#141414]/60 px-2.5 text-[11px] font-medium text-[#a1a19e] backdrop-blur-md hover:bg-[#242424] hover:text-[#ececea]"
                  >
                    <Search className="h-3 w-3" />
                    <span className="hidden sm:inline">Search</span>
                    <kbd className="rounded border border-white/[0.1] bg-white/[0.04] px-1 py-0.2 font-mono text-[10px]">
                      ⌘K
                    </kbd>
                  </Button>
                  <CurrencyConverterPopover
                    open={currencyOpen}
                    onOpenChange={setCurrencyOpen}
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
                    onSetAccentPreset={setAccentPreset}
                    onSetDensity={setDensity}
                    onSetSurface={setSurface}
                    onToggleSound={toggleSound}
                  />
                </>
              }
              actions={
                <FocusModeSwitcher
                  modes={focusModes}
                  activeModeId={activeFocusMode.id}
                  onSelect={setActiveFocusMode}
                />
              }
            />

            <div className="mx-auto max-w-[1400px] px-4 pt-6 pb-24 sm:px-7 md:pb-16 lg:px-10">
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
                        className={`skeleton-shimmer h-[156px] rounded-2xl border border-white/[0.06] bg-white/[0.03] ${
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
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <BentoGrid
                      focusMode={activeFocusMode}
                      customizing={customizing}
                      density={density}
                      live={{
                        timer,
                        activityMap,
                        onCheckIn: () => void bumpActivity(1, true),
                        dailyReflection,
                        reflectionSavedAt,
                        onSaveReflection: (text) => void saveReflection(text),
                        budgetMetrics: budget.currentMonthMetrics,
                        onOpenBudget: () => setActiveTab("budget"),
                        plannerItems: records.byCollection.planner,
                        onOpenPlanner: () => setActiveTab("planner"),
                        workoutItems: records.byCollection.workouts,
                        onOpenWorkouts: () => setActiveTab("workouts"),
                        overallRank: workouts.overallRank,
                        workoutHistoryCount: workouts.state.history.length,
                        hasActiveWorkout: Boolean(workouts.state.activeSession),
                        weather,
                        animeItems,
                        onOpenSync: () => setSyncOpen(true),
                      }}
                      onToggleCustomize={toggleCustomizing}
                      onAddWidget={addWidget}
                      onRemoveWidget={removeWidget}
                      onMoveWidget={moveWidget}
                      onCycleSize={cycleWidgetSize}
                      onResetLayout={resetCurrentLayout}
                    />
                  </motion.div>
                ) : activeTab === "budget" ? (
                  <BudgetView
                    key="budget"
                    metrics={budget.metrics}
                    categories={budget.state.categories}
                    recurringBills={budget.state.recurringBills}
                    selectedMonth={budget.selectedMonth}
                    currentMonthKey={budget.currentMonthKey}
                    onPrevMonth={budget.prevMonth}
                    onNextMonth={budget.nextMonth}
                    onGoToCurrentMonth={budget.goToCurrentMonth}
                    onUpdateIncome={(amt) => budget.setMonthIncome(amt)}
                    onAddExpense={budget.addExpense}
                    onDeleteExpense={budget.deleteExpense}
                    onUpdateCategoryLimit={budget.updateCategoryLimit}
                    onAddCategory={budget.addCategory}
                    onDeleteCategory={budget.deleteCategory}
                    onToggleBill={budget.toggleBillActive}
                    onAddBill={budget.addBill}
                    onDeleteBill={budget.deleteBill}
                    onClearMonthExpenses={budget.clearMonthExpenses}
                    onOpenCurrency={() => setCurrencyOpen(true)}
                  />
                ) : activeTab === "workouts" ? (
                  <WorkoutsView key="workouts" tracker={workouts} />
                ) : activeTab === "japan" ? (
                  <JapanTripView key="japan" trip={japanTrip} />
                ) : (
                  <ModuleWorkspace
                    key={activeTab}
                    collection={activeTab}
                    items={records.byCollection[activeTab]}
                    onCreateItem={(overrides) =>
                      records.createItem(activeTab, overrides)
                    }
                    onUpdateItem={(id, patch) =>
                      records.updateItem(activeTab, id, patch)
                    }
                    onCycleStatus={(id) => records.cycleStatus(activeTab, id)}
                    onDeleteItem={(id) => records.deleteItem(activeTab, id)}
                    onSaveNote={(item, html) =>
                      records.saveNoteContent(activeTab, item, html)
                    }
                  />
                )}
              </AnimatePresence>
              </Suspense>
            </div>
          </main>

          <MobileBottomBar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            onOpenMenu={() => setMobileMenuOpen(true)}
          />

          <FloatingWorkoutPill
            visible={showFloatingWorkout}
            name={workouts.state.activeSession?.name ?? "Workout"}
            elapsedSeconds={workouts.liveElapsedSeconds}
            running={workouts.isTimerRunning}
            restSecondsLeft={workouts.restSecondsLeft}
            onTogglePause={workouts.togglePauseTimer}
            onOpenWorkouts={() => setActiveTab("workouts")}
          />

          <FloatingTimerPill
            visible={showFloatingTimer}
            formatted={timer.formatted}
            running={timer.running}
            progress={timer.progress}
            onToggle={timer.toggle}
            onReset={timer.reset}
            onFocusHome={() => setActiveTab("homescreen")}
          />

          <CommandPalette
            open={commandOpen}
            onOpenChange={setCommandOpen}
            focusModes={focusModes}
            activeFocusMode={activeFocusMode}
            activeTab={activeTab}
            customizing={customizing}
            density={density}
            soundEnabled={soundEnabled}
            timerRunning={timer.running}
            accentPreset={accentPreset}
            onSelectTab={setActiveTab}
            onSelectFocusMode={setActiveFocusMode}
            onToggleCustomize={toggleCustomizing}
            onToggleTimer={timer.toggle}
            onToggleSidebar={toggleSidebar}
            onToggleSound={toggleSound}
            onSetDensity={setDensity}
            onSetAccentPreset={setAccentPreset}
            onAddWidget={addWidget}
            onCheckIn={() => void bumpActivity(1, true)}
            onResetLayout={resetCurrentLayout}
            onOpenCurrency={() => setCurrencyOpen(true)}
            onOpenSync={() => setSyncOpen(true)}
            onOpenQuickExpense={() => setQuickExpenseOpen(true)}
          />

          <QuickLogExpenseDialog
            open={quickExpenseOpen}
            onOpenChange={setQuickExpenseOpen}
            categories={budget.state.categories}
            onLogExpense={budget.addExpense}
          />

          <SyncSettingsDialog
            open={syncOpen}
            onOpenChange={setSyncOpen}
            onWeatherCityChanged={reloadLiveFeeds}
          />
        </div>
      </TooltipProvider>
    </MotionConfig>
  );
}

export default App;
