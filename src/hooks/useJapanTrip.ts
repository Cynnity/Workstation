import { useCallback, useEffect, useMemo, useState } from "react";
import { getSetting } from "@/lib/db";
import type { CachedRates } from "@/lib/currency";
import { storage } from "@/lib/storage";
import { createStarterJapanTrip, guessCoords } from "@/lib/tripParser";
import {
  TRIP_DAY_COLORS,
  type JapanTripState,
  type TripCategory,
  type TripDay,
  type TripExpense,
  type TripStop,
} from "@/types/trip";

const TRIP_FILE = "japan-trip.json";

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function useJapanTrip(onActivity?: () => void) {
  const [state, setState] = useState<JapanTripState>(() =>
    createStarterJapanTrip(),
  );
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      try {
        const [saved, fxCache] = await Promise.all([
          storage.readJson<JapanTripState>(TRIP_FILE),
          getSetting<CachedRates | null>("currency.ratesCache", null),
        ]);
        if (cancelled) return;

        const latestJpy = fxCache?.rates?.JPY;
        if (saved && saved.version === 1 && Array.isArray(saved.days)) {
          setState(
            latestJpy ? { ...saved, jpyPerUsd: latestJpy } : saved,
          );
        } else {
          const starter = createStarterJapanTrip();
          if (latestJpy) starter.jpyPerUsd = latestJpy;
          setState(starter);
          await storage.writeJson(TRIP_FILE, starter);
        }
      } catch (err) {
        console.warn("[japan-trip] Failed to hydrate japan-trip.json:", err);
      } finally {
        if (!cancelled) setHydrated(true);
      }
    }

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  const persist = useCallback(
    (updater: (prev: JapanTripState) => JapanTripState) => {
      setState((prev) => {
        const next = { ...updater(prev), updatedAt: Date.now() };
        void storage.writeJson(TRIP_FILE, next);
        return next;
      });
    },
    [],
  );

  const stats = useMemo(() => {
    const totalStops = state.days.reduce((s, d) => s + d.stops.length, 0);
    const visitedStops = state.days.reduce(
      (s, d) => s + d.stops.filter((st) => st.visited).length,
      0,
    );
    const plannedJpy = state.days.reduce(
      (s, d) => s + d.stops.reduce((acc, st) => acc + st.costJpy, 0),
      0,
    );
    const spentJpy = state.expenses.reduce((s, e) => s + e.amountJpy, 0);
    const jpyPerUsd = state.jpyPerUsd || 151.5;
    const totalBudgetJpy = Math.round(state.totalBudgetUsd * jpyPerUsd);
    const remainingJpy = totalBudgetJpy - spentJpy;
    const remainingUsd = remainingJpy / jpyPerUsd;
    const plannedUsd = plannedJpy / jpyPerUsd;
    const spentUsd = spentJpy / jpyPerUsd;
    const perDaySafeJpy =
      state.days.length > 0 ? Math.round(remainingJpy / state.days.length) : remainingJpy;

    return {
      totalStops,
      visitedStops,
      plannedJpy,
      plannedUsd,
      spentJpy,
      spentUsd,
      totalBudgetJpy,
      remainingJpy,
      remainingUsd,
      perDaySafeJpy,
      perDaySafeUsd: perDaySafeJpy / jpyPerUsd,
      spentRatio: totalBudgetJpy > 0 ? spentJpy / totalBudgetJpy : 0,
      plannedRatio: totalBudgetJpy > 0 ? plannedJpy / totalBudgetJpy : 0,
    };
  }, [state]);

  const setTotalBudgetUsd = useCallback(
    (usd: number) => {
      const safe = Math.max(0, Number.isFinite(usd) ? usd : 0);
      persist((prev) => ({ ...prev, totalBudgetUsd: Math.round(safe) }));
    },
    [persist],
  );

  const toggleStopVisited = useCallback(
    (dayId: string, stopId: string) => {
      persist((prev) => ({
        ...prev,
        days: prev.days.map((d) =>
          d.id === dayId
            ? {
                ...d,
                stops: d.stops.map((s) =>
                  s.id === stopId ? { ...s, visited: !s.visited } : s,
                ),
              }
            : d,
        ),
      }));
      onActivity?.();
    },
    [persist, onActivity],
  );

  const addStop = useCallback(
    (
      dayId: string,
      input: {
        time: string;
        title: string;
        category: TripCategory;
        costJpy: number;
        notes?: string;
        lat?: number;
        lng?: number;
      },
    ) => {
      persist((prev) => ({
        ...prev,
        days: prev.days.map((d) => {
          if (d.id !== dayId) return d;
          const coords =
            input.lat != null && input.lng != null
              ? ([input.lat, input.lng] as [number, number])
              : guessCoords(`${input.title} ${input.notes ?? ""}`, d.city);
          const stop: TripStop = {
            id: makeId("stop"),
            time: input.time,
            title: input.title.trim() || "New Stop",
            category: input.category,
            costJpy: Math.max(0, Math.round(input.costJpy || 0)),
            lat: coords[0],
            lng: coords[1],
            notes: input.notes?.trim() || undefined,
            visited: false,
          };
          return { ...d, stops: [...d.stops, stop] };
        }),
      }));
      onActivity?.();
    },
    [persist, onActivity],
  );

  const deleteStop = useCallback(
    (dayId: string, stopId: string) => {
      persist((prev) => ({
        ...prev,
        days: prev.days.map((d) =>
          d.id === dayId
            ? { ...d, stops: d.stops.filter((s) => s.id !== stopId) }
            : d,
        ),
      }));
    },
    [persist],
  );

  const moveStop = useCallback(
    (dayId: string, stopId: string, dir: -1 | 1) => {
      persist((prev) => ({
        ...prev,
        days: prev.days.map((d) => {
          if (d.id !== dayId) return d;
          const idx = d.stops.findIndex((s) => s.id === stopId);
          if (idx === -1) return d;
          const nextIdx = idx + dir;
          if (nextIdx < 0 || nextIdx >= d.stops.length) return d;
          const copy = [...d.stops];
          const [moved] = copy.splice(idx, 1);
          copy.splice(nextIdx, 0, moved);
          return { ...d, stops: copy };
        }),
      }));
    },
    [persist],
  );

  const addDay = useCallback(
    (city: string, date = "") => {
      persist((prev) => {
        const num = prev.days.length + 1;
        const day: TripDay = {
          id: makeId("day"),
          dayNumber: num,
          date,
          city: city.trim() || "Japan",
          color: TRIP_DAY_COLORS[(num - 1) % TRIP_DAY_COLORS.length],
          stops: [],
        };
        return { ...prev, days: [...prev.days, day] };
      });
    },
    [persist],
  );

  const deleteDay = useCallback(
    (dayId: string) => {
      persist((prev) => ({
        ...prev,
        days: prev.days
          .filter((d) => d.id !== dayId)
          .map((d, idx) => ({ ...d, dayNumber: idx + 1 })),
      }));
    },
    [persist],
  );

  const addExpense = useCallback(
    (input: {
      title: string;
      amountJpy: number;
      category: TripCategory;
      date: string;
      dayId?: string;
    }) => {
      const entry: TripExpense = {
        id: makeId("jpx"),
        date: input.date,
        title: input.title.trim() || "Japan Expense",
        category: input.category,
        amountJpy: Math.max(0, Math.round(input.amountJpy || 0)),
        dayId: input.dayId,
        createdAt: Date.now(),
      };
      persist((prev) => ({
        ...prev,
        expenses: [entry, ...prev.expenses],
      }));
      onActivity?.();
    },
    [persist, onActivity],
  );

  const deleteExpense = useCallback(
    (id: string) => {
      persist((prev) => ({
        ...prev,
        expenses: prev.expenses.filter((e) => e.id !== id),
      }));
    },
    [persist],
  );

  const importDays = useCallback(
    (
      importedDays: TripDay[],
      mode: "replace" | "append",
      meta?: { tripName?: string; budgetUsd?: number },
    ) => {
      persist((prev) => {
        if (mode === "replace") {
          return {
            ...prev,
            tripName: meta?.tripName ?? prev.tripName,
            totalBudgetUsd: meta?.budgetUsd ?? prev.totalBudgetUsd,
            days: importedDays.map((d, i) => ({
              ...d,
              dayNumber: i + 1,
              color: TRIP_DAY_COLORS[i % TRIP_DAY_COLORS.length],
            })),
          };
        }
        const offset = prev.days.length;
        const appended = importedDays.map((d, i) => ({
          ...d,
          dayNumber: offset + i + 1,
          color: TRIP_DAY_COLORS[(offset + i) % TRIP_DAY_COLORS.length],
        }));
        return {
          ...prev,
          days: [...prev.days, ...appended],
        };
      });
      onActivity?.();
    },
    [persist, onActivity],
  );

  return {
    hydrated,
    state,
    stats,
    setTotalBudgetUsd,
    toggleStopVisited,
    addStop,
    deleteStop,
    moveStop,
    addDay,
    deleteDay,
    addExpense,
    deleteExpense,
    importDays,
  };
}
