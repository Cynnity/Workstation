import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cloneFocusModes, DEFAULT_FOCUS_MODES } from "../config/focusModes";
import { getTodayDateKey, WIDGET_CATALOG } from "../config/widgets";
import { useTodayKey } from "./useNow";
import {
  PREF_KEYS,
  dailyReflectionPageId,
  ensureSeedData,
  getSetting,
  loadActivityMap,
  loadFocusModes,
  recordActivity,
  saveFocusMode,
  setSetting,
} from "../lib/db";
import { playChime, playUiTick } from "../lib/sound";
import { storage } from "../lib/storage";
import { onFileChange } from "../lib/sync/fileEvents";
import type {
  AccentPresetId,
  FocusModeConfig,
  FocusModeId,
  GridDensity,
  SurfaceStyle,
  TabId,
  WidgetInstance,
  WidgetSize,
  WidgetType,
} from "../types/workstation";

function makeWidgetInstanceId(type: WidgetType): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${type}-${Date.now().toString(36)}-${rand}`;
}

export function useWorkstationState() {
  const [hydrated, setHydrated] = useState(false);
  const [focusModes, setFocusModes] = useState<FocusModeConfig[]>(() =>
    cloneFocusModes(),
  );
  const [activeFocusModeId, setActiveFocusModeId] =
    useState<FocusModeId>("default");
  const [activeTab, setActiveTabState] = useState<TabId>("homescreen");
  const [sidebarCollapsed, setSidebarCollapsedState] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [density, setDensityState] = useState<GridDensity>("cozy");
  const [surface, setSurfaceState] = useState<SurfaceStyle>("charcoal");
  const [accentPreset, setAccentPresetState] = useState<AccentPresetId>("auto");
  const [soundEnabled, setSoundEnabledState] = useState(false);
  const [activityMap, setActivityMap] = useState<Record<string, number>>({});
  const [dailyReflection, setDailyReflectionState] = useState("");
  const [reflectionSavedAt, setReflectionSavedAt] = useState<number | null>(
    null,
  );

  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      try {
        await ensureSeedData();
        const today = getTodayDateKey();
        const [
          modes,
          savedTab,
          savedMode,
          savedCollapsed,
          savedDensity,
          savedSurface,
          savedAccent,
          savedSound,
          savedActivity,
          savedReflection,
        ] = await Promise.all([
          loadFocusModes(),
          getSetting<TabId>(PREF_KEYS.activeTab, "homescreen"),
          getSetting<FocusModeId>(PREF_KEYS.activeFocusMode, "default"),
          getSetting<boolean>(PREF_KEYS.sidebarCollapsed, false),
          getSetting<GridDensity>(PREF_KEYS.density, "cozy"),
          getSetting<SurfaceStyle>(PREF_KEYS.surface, "charcoal"),
          getSetting<AccentPresetId>(PREF_KEYS.accentPreset, "auto"),
          getSetting<boolean>(PREF_KEYS.soundEnabled, false),
          loadActivityMap(),
          storage.readMarkdown(dailyReflectionPageId(today)),
        ]);

        if (cancelled) return;

        const resolvedModes = modes.length > 0 ? modes : cloneFocusModes();
        const modeObj =
          resolvedModes.find((m) => m.id === savedMode) ?? resolvedModes[0];
        const safeTab = modeObj.visibleTabs.includes(savedTab)
          ? savedTab
          : "homescreen";

        setFocusModes(resolvedModes);
        setActiveFocusModeId(modeObj.id);
        setActiveTabState(safeTab);
        setSidebarCollapsedState(Boolean(savedCollapsed));
        setDensityState(savedDensity === "compact" ? "compact" : "cozy");
        setSurfaceState(
          (["obsidian", "light", "system"] as const).find(
            (s) => s === savedSurface,
          ) ?? "charcoal",
        );
        setAccentPresetState(savedAccent || "auto");
        setSoundEnabledState(Boolean(savedSound));
        setActivityMap(savedActivity);
        setDailyReflectionState(savedReflection ?? "");
      } catch (err) {
        console.warn("[workstation] Failed to hydrate Dexie state:", err);
      } finally {
        if (!cancelled) setHydrated(true);
      }
    }

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  // A tab left open overnight starts the new day with a blank reflection
  const todayKey = useTodayKey();
  const loadedDayRef = useRef(todayKey);
  useEffect(() => {
    if (loadedDayRef.current === todayKey) return;
    loadedDayRef.current = todayKey;
    void storage
      .readMarkdown(dailyReflectionPageId(todayKey))
      .then((text) => setDailyReflectionState(text ?? ""));
  }, [todayKey]);

  // Today's reflection may also be written on another device
  useEffect(
    () =>
      onFileChange(({ path, next }) => {
        if (path === `pages/${dailyReflectionPageId(todayKey)}.md`) {
          setDailyReflectionState(next ?? "");
        }
      }),
    [todayKey],
  );

  const activeFocusMode = useMemo(
    () =>
      focusModes.find((m) => m.id === activeFocusModeId) ??
      focusModes[0] ??
      DEFAULT_FOCUS_MODES[0],
    [focusModes, activeFocusModeId],
  );

  const setActiveTab = useCallback(
    (tab: TabId) => {
      playUiTick(soundEnabled, 640);
      setActiveTabState(tab);
      void setSetting(PREF_KEYS.activeTab, tab);
    },
    [soundEnabled],
  );

  const setActiveFocusMode = useCallback(
    (modeId: FocusModeId) => {
      const next = focusModes.find((m) => m.id === modeId);
      if (!next) return;

      playUiTick(soundEnabled, 740);
      setActiveFocusModeId(next.id);
      void setSetting(PREF_KEYS.activeFocusMode, next.id);

      if (!next.visibleTabs.includes(activeTab)) {
        setActiveTabState("homescreen");
        void setSetting(PREF_KEYS.activeTab, "homescreen");
      }
    },
    [focusModes, activeTab, soundEnabled],
  );

  const toggleSidebar = useCallback(() => {
    playUiTick(soundEnabled, 520);
    setSidebarCollapsedState((prev) => {
      const next = !prev;
      void setSetting(PREF_KEYS.sidebarCollapsed, next);
      return next;
    });
  }, [soundEnabled]);

  const setDensity = useCallback(
    (next: GridDensity) => {
      playUiTick(soundEnabled, 600);
      setDensityState(next);
      void setSetting(PREF_KEYS.density, next);
    },
    [soundEnabled],
  );

  const setSurface = useCallback(
    (next: SurfaceStyle) => {
      playUiTick(soundEnabled, 560);
      setSurfaceState(next);
      void setSetting(PREF_KEYS.surface, next);
    },
    [soundEnabled],
  );

  const setAccentPreset = useCallback(
    (next: AccentPresetId) => {
      playUiTick(soundEnabled, 780);
      setAccentPresetState(next);
      void setSetting(PREF_KEYS.accentPreset, next);
    },
    [soundEnabled],
  );

  const toggleSound = useCallback(() => {
    setSoundEnabledState((prev) => {
      const next = !prev;
      if (next) playUiTick(true, 820);
      void setSetting(PREF_KEYS.soundEnabled, next);
      return next;
    });
  }, []);

  const bumpActivity = useCallback(
    async (amount = 1, celebrate = false) => {
      const today = getTodayDateKey();
      const nextCount = await recordActivity(amount, today);
      setActivityMap((prev) => ({ ...prev, [today]: nextCount }));
      if (celebrate) {
        playChime(soundEnabled);
      } else {
        playUiTick(soundEnabled, 880);
      }
    },
    [soundEnabled],
  );

  const saveReflection = useCallback(
    async (text: string) => {
      const isFirstToday = dailyReflection.trim().length === 0;
      setDailyReflectionState(text);
      const today = getTodayDateKey();
      await storage.writeMarkdown(dailyReflectionPageId(today), text);
      setReflectionSavedAt(Date.now());
      // Edits to the same reflection don't add to the streak again
      if (isFirstToday && text.trim().length > 0) {
        await bumpActivity(1, true);
      }
    },
    [bumpActivity, dailyReflection],
  );

  const updateCurrentLayout = useCallback(
    (updater: (current: WidgetInstance[]) => WidgetInstance[]) => {
      setFocusModes((prev) =>
        prev.map((mode) => {
          if (mode.id !== activeFocusMode.id) return mode;
          const updated: FocusModeConfig = {
            ...mode,
            layout: updater(mode.layout),
          };
          void saveFocusMode(updated);
          return updated;
        }),
      );
    },
    [activeFocusMode.id],
  );

  const addWidget = useCallback(
    (type: WidgetType) => {
      playUiTick(soundEnabled, 760);
      const def = WIDGET_CATALOG[type];
      const instance: WidgetInstance = {
        id: makeWidgetInstanceId(type),
        type,
        size: def.defaultSize,
      };
      updateCurrentLayout((layout) => [...layout, instance]);
    },
    [updateCurrentLayout, soundEnabled],
  );

  const removeWidget = useCallback(
    (instanceId: string) => {
      playUiTick(soundEnabled, 420);
      updateCurrentLayout((layout) =>
        layout.filter((item) => item.id !== instanceId),
      );
    },
    [updateCurrentLayout, soundEnabled],
  );

  const moveWidget = useCallback(
    (instanceId: string, direction: -1 | 1) => {
      playUiTick(soundEnabled, 660);
      updateCurrentLayout((layout) => {
        const index = layout.findIndex((item) => item.id === instanceId);
        if (index === -1) return layout;
        const target = index + direction;
        if (target < 0 || target >= layout.length) return layout;

        const next = [...layout];
        const [moved] = next.splice(index, 1);
        next.splice(target, 0, moved);
        return next;
      });
    },
    [updateCurrentLayout, soundEnabled],
  );

  const cycleWidgetSize = useCallback(
    (instanceId: string) => {
      playUiTick(soundEnabled, 700);
      updateCurrentLayout((layout) =>
        layout.map((item) => {
          if (item.id !== instanceId) return item;
          const allowed = WIDGET_CATALOG[item.type].allowedSizes;
          if (allowed.length <= 1) return item;
          const nextIdx = (allowed.indexOf(item.size) + 1) % allowed.length;
          const nextSize: WidgetSize = allowed[nextIdx];
          return { ...item, size: nextSize };
        }),
      );
    },
    [updateCurrentLayout, soundEnabled],
  );

  const resetCurrentLayout = useCallback(() => {
    playUiTick(soundEnabled, 480);
    const preset = DEFAULT_FOCUS_MODES.find((m) => m.id === activeFocusMode.id);
    if (!preset) return;
    const restored: FocusModeConfig = {
      ...preset,
      visibleTabs: [...preset.visibleTabs],
      layout: preset.layout.map((widget) => ({ ...widget })),
    };
    setFocusModes((prev) =>
      prev.map((m) => (m.id === restored.id ? restored : m)),
    );
    void saveFocusMode(restored);
  }, [activeFocusMode.id, soundEnabled]);

  const toggleCustomizing = useCallback(() => {
    playUiTick(soundEnabled, 620);
    setCustomizing((prev) => !prev);
  }, [soundEnabled]);

  return {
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
  };
}
