import { useCallback, useMemo } from "react";
import { usePersistedState } from "@/hooks/usePersistedState";
import { useToast } from "@/components/ToastProvider";
import { makeId } from "@/lib/id";
import { removeById } from "@/lib/removeById";
import { withExpense } from "@/lib/shopping";
import { deleteTickets, loadTickets, saveTickets } from "@/lib/tickets";
import { expenseYen, loggedByHand, mergeExpenses, type ImportedExpense } from "@/lib/tripExpenses";
import { keepProgress, mergeBookings, mergeNotes, sortBookings, updateTripStop, type StopPatch } from "@/lib/tripEdits";
import { createStarterJapanTrip, guessCoords } from "@/lib/tripParser";
import { placeOf, rateOf, roundMoney } from "@/lib/tripPlace";
import { blankTrip, JAPAN_ENTRY } from "@/lib/trips";
import {
  TRIP_DAY_COLORS,
  type TripState,
  type TripBudgetGroup,
  type TripExpenseCategory,
  type LastTrain,
  type TripBooking,
  type TripCategory,
  type TripDay,
  type TripExpense,
  type TripPackingItem,
  type TripStop,
} from "@/types/trip";

const SAMPLE_EXPENSES = ["jpx-1", "jpx-2"];

/** Only shows when a trip's file can't be read, as the file is made before the trip is opened */
const unreadable = () => blankTrip({ name: "Trip", country: "US", currency: "USD", timeZone: "America/New_York", start: "", end: "", budgetUsd: 0, rate: 1 });

/** One trip in a file of its own. The file stays the same for as long as the hook is in use. */
export function useTrip(onActivity?: () => void, fileName = JAPAN_ENTRY.file) {
  const { state, settled, update: persist } =
    usePersistedState<TripState>({
      fileName,
      createInitial: fileName === JAPAN_ENTRY.file ? createStarterJapanTrip : unreadable,
      isValid: (stored) => stored.version === 1 && Array.isArray(stored.days),
    });

  const { show, undo } = useToast();

  /** Adopts the latest cached FX rate so its totals in both currencies agree with the converter */
  const syncFxRate = useCallback(
    (jpyPerUsd: number | undefined) => {
      if (!jpyPerUsd || !Number.isFinite(jpyPerUsd)) return;
      persist((prev) =>
        prev.jpyPerUsd === jpyPerUsd ? prev : { ...prev, jpyPerUsd },
      );
    },
    [persist],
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
    const jpyPerUsd = rateOf(state);
    const round = (amount: number) => roundMoney(amount, placeOf(state).currency);
    const spentJpy = round(state.expenses.reduce((s, e) => s + expenseYen(e, jpyPerUsd), 0));
    const totalBudgetJpy = round(state.totalBudgetUsd * jpyPerUsd);
    const remainingJpy = totalBudgetJpy - spentJpy;
    const remainingUsd = remainingJpy / jpyPerUsd;
    const plannedUsd = plannedJpy / jpyPerUsd;
    const spentUsd = spentJpy / jpyPerUsd;
    const perDaySafeJpy =
      state.days.length > 0 ? round(remainingJpy / state.days.length) : remainingJpy;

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

  /** Without an amount, the category goes back to having no budget */
  const setCategoryBudget = useCallback(
    (group: TripBudgetGroup, usd: number | undefined) =>
      persist((prev) =>
        prev.categoryBudgets?.[group] === usd
          ? prev
          : { ...prev, categoryBudgets: { ...prev.categoryBudgets, [group]: usd } },
      ),
    [persist],
  );

  const rename = useCallback(
    (tripName: string) => persist((prev) => (tripName.trim() ? { ...prev, tripName: tripName.trim() } : prev)),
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
              : placeOf(prev).japan
                ? guessCoords(`${input.title} ${input.notes ?? ""}`, d.city)
                : [0, 0];
          const stop: TripStop = {
            id: makeId("stop"),
            time: input.time,
            title: input.title.trim() || "New Stop",
            category: input.category,
            costJpy: Math.max(0, roundMoney(input.costJpy || 0, placeOf(prev).currency)),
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
      const editStops = (edit: (stops: TripStop[]) => TripStop[]) =>
        persist((prev) => ({
          ...prev,
          days: prev.days.map((d) =>
            d.id === dayId ? { ...d, stops: edit(d.stops) } : d,
          ),
        }));
      editStops((stops) => {
        const { rest, removed, restore } = removeById(stops, stopId);
        if (removed) undo(removed.title, () => editStops(restore));
        return rest;
      });
    },
    [persist, undo],
  );

  const updateStop = useCallback(
    (dayId: string, stopId: string, patch: StopPatch, toDayId = dayId) => {
      persist((prev) => ({
        ...prev,
        days: updateTripStop(prev.days, dayId, stopId, patch, toDayId),
      }));
    },
    [persist],
  );

  const updatePacking = useCallback(
    (edit: (items: TripPackingItem[]) => TripPackingItem[]) =>
      persist((prev) => ({ ...prev, packing: edit(prev.packing ?? []) })),
    [persist],
  );

  const addPacking = useCallback(
    (items: Omit<TripPackingItem, "id">[]) =>
      updatePacking((prev) => [
        ...prev,
        ...items.map((item, i) => ({ ...item, id: `${makeId("pack")}${i}` })),
      ]),
    [updatePacking],
  );

  const togglePacked = useCallback(
    (id: string) =>
      updatePacking((prev) =>
        prev.map((p) => (p.id === id ? { ...p, packed: !p.packed } : p)),
      ),
    [updatePacking],
  );

  const unpackAll = useCallback(
    () => updatePacking((prev) => prev.map((p) => ({ ...p, packed: false }))),
    [updatePacking],
  );

  const deletePacking = useCallback(
    (id: string) =>
      updatePacking((prev) => {
        const { rest, removed, restore } = removeById(prev, id);
        if (removed) undo(removed.text, () => updatePacking(restore));
        return rest;
      }),
    [updatePacking, undo],
  );

  const setNotes = useCallback(
    (notes: string) => persist((prev) => ({ ...prev, notes: notes.trim() })),
    [persist],
  );

  /** Adds the booking, or replaces the one with the same id. */
  const saveBooking = useCallback(
    (input: Omit<TripBooking, "id"> & { id?: string }) => {
      const booking: TripBooking = { ...input, id: input.id ?? makeId("bkg") };
      persist((prev) => ({
        ...prev,
        bookings: sortBookings([
          ...(prev.bookings ?? []).filter((b) => b.id !== booking.id),
          booking,
        ]),
      }));
    },
    [persist],
  );

  const bookings = state.bookings;
  const deleteBooking = useCallback(
    (id: string) => {
      const ids = bookings?.find((b) => b.id === id)?.tickets ?? [];
      const pictures = loadTickets(ids);
      const cleared = pictures.then(() => deleteTickets(ids));
      persist((prev) => {
        const { rest, removed, restore } = removeById(prev.bookings ?? [], id);
        if (removed) {
          undo(removed.title, () => {
            void cleared.then(async () => saveTickets(await pictures));
            persist((now) => ({
              ...now,
              bookings: restore(now.bookings ?? []),
            }));
          });
        }
        return { ...prev, bookings: rest };
      });
    },
    [bookings, persist, undo],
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
          city: city.trim() || placeOf(prev).name,
          color: TRIP_DAY_COLORS[(num - 1) % TRIP_DAY_COLORS.length],
          stops: [],
        };
        return { ...prev, days: [...prev.days, day] };
      });
    },
    [persist],
  );

  const setLastTrain = useCallback(
    (dayId: string, lastTrain: LastTrain | undefined) => {
      persist((prev) => ({
        ...prev,
        days: prev.days.map((d) => (d.id === dayId ? { ...d, lastTrain } : d)),
      }));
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

  const { country, currency: money, timeZone } = state;
  const place = useMemo(() => ({ country, currency: money, timeZone }), [country, money, timeZone]);
  const addExpense = useCallback(
    (input: {
      title: string;
      amountJpy: number;
      category: TripExpenseCategory;
      date: string;
      dayId?: string;
    }) => {
      const { currency, japan } = placeOf(place);
      const entry: TripExpense = {
        id: makeId("jpx"),
        date: input.date,
        title: input.title.trim() || (japan ? "Japan Expense" : "Expense"),
        category: input.category,
        amountJpy: Math.max(0, roundMoney(input.amountJpy || 0, currency)),
        dayId: input.dayId,
        createdAt: Date.now(),
      };
      persist((prev) => ({
        ...prev,
        expenses: [entry, ...prev.expenses],
      }));
      onActivity?.();
      return entry.id;
    },
    [persist, onActivity, place],
  );

  /** Logs an expense that has its own id. The same id again replaces it. */
  const logExpense = useCallback(
    (expense: TripExpense) => {
      persist((prev) => ({ ...prev, expenses: withExpense(prev.expenses, expense) }));
      onActivity?.();
    },
    [persist, onActivity],
  );

  /** For taking back what was just logged; deleteExpense offers an undo itself */
  const removeExpense = useCallback(
    (id: string) => persist((prev) => ({ ...prev, expenses: prev.expenses.filter((e) => e.id !== id) })),
    [persist],
  );

  const deleteExpense = useCallback(
    (id: string) => {
      persist((prev) => {
        const { rest, removed, restore } = removeById(prev.expenses, id);
        if (removed) {
          undo(removed.title, () =>
            persist((now) => ({ ...now, expenses: restore(now.expenses) })),
          );
        }
        return { ...prev, expenses: rest };
      });
    },
    [persist, undo],
  );

  const importDays = useCallback(
    (
      importedDays: TripDay[],
      mode: "replace" | "append",
      meta?: {
        tripName?: string;
        budgetUsd?: number;
        categoryBudgets?: TripState["categoryBudgets"];
        bookings?: TripBooking[];
        packing?: TripPackingItem[];
        expenses?: ImportedExpense[];
        notes?: string;
        /** Takes back what was imported elsewhere, such as to-dos */
        onUndo?: () => void;
      },
    ) => {
      persist((prev) => {
        // Importing twice shouldn't list the same flight or socks twice
        const newPacking = (meta?.packing ?? []).filter(
          (p) =>
            !prev.packing?.some((x) => x.text.toLowerCase() === p.text.toLowerCase()),
        );
        // The sample trip's spending goes with the sample trip
        const spent =
          mode === "replace" ? prev.expenses.filter((e) => !SAMPLE_EXPENSES.includes(e.id)) : prev.expenses;
        const incoming = meta?.expenses ?? [];
        const own = loggedByHand(spent, incoming).length;
        const extras = {
          expenses: mergeExpenses(spent, incoming, rateOf(prev), placeOf(prev).currency),
          ...(meta?.bookings?.length && {
            bookings: mergeBookings(prev.bookings ?? [], meta.bookings),
          }),
          ...(newPacking.length > 0 && {
            packing: [...(prev.packing ?? []), ...newPacking],
          }),
          ...(meta?.notes && { notes: mergeNotes(prev.notes ?? "", meta.notes) }),
        };
        show({
          key: "undo",
          message: own
            ? `Itinerary imported. Kept your own entry for ${own} expense${own === 1 ? "" : "s"}`
            : "Itinerary imported",
          durationMs: 12_000,
          action: {
            label: "Undo",
            run: () => {
              meta?.onUndo?.();
              persist((now) => ({
                ...now,
                tripName: prev.tripName,
                totalBudgetUsd: prev.totalBudgetUsd,
                categoryBudgets: prev.categoryBudgets,
                days: prev.days,
                expenses: prev.expenses,
                bookings: prev.bookings,
                packing: prev.packing,
                notes: prev.notes,
              }));
            },
          },
        });
        if (mode === "replace") {
          return {
            ...prev,
            ...extras,
            tripName: meta?.tripName ?? prev.tripName,
            totalBudgetUsd: meta?.budgetUsd ?? prev.totalBudgetUsd,
            categoryBudgets: { ...prev.categoryBudgets, ...meta?.categoryBudgets },
            days: keepProgress(prev.days, importedDays).map((d, i) => ({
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
          ...extras,
          days: [...prev.days, ...appended],
        };
      });
      onActivity?.();
    },
    [persist, onActivity, show],
  );

  return {
    settled,
    state,
    stats,
    syncFxRate,
    rename,
    setTotalBudgetUsd,
    setCategoryBudget,
    toggleStopVisited,
    addStop,
    deleteStop,
    updateStop,
    setNotes,
    saveBooking,
    deleteBooking,
    addPacking,
    togglePacked,
    unpackAll,
    deletePacking,
    moveStop,
    addDay,
    setLastTrain,
    deleteDay,
    addExpense,
    logExpense,
    removeExpense,
    deleteExpense,
    importDays,
  };
}

export type Trip = ReturnType<typeof useTrip>;
