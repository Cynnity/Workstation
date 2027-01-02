import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useUndo } from "@/components/ToastProvider";
import { useTodayKey } from "@/hooks/useNow";
import { usePersistedState } from "@/hooks/usePersistedState";
import { useTrip, type Trip } from "@/hooks/useTrip";
import type { CachedRates } from "@/lib/currency";
import { makeId } from "@/lib/id";
import { refreshFxIfStale } from "@/lib/liveApis";
import { storage } from "@/lib/storage";
import { onFileChange } from "@/lib/sync/fileEvents";
import { placeOf, rateOf } from "@/lib/tripPlace";
import { activeTripId, blankTrip, emptyTrips, JAPAN_ENTRY, missingEntries, tripColor, tripDates, tripFile, tripIdOf, type NewTrip } from "@/lib/trips";
import type { TripState } from "@/types/trip";
import type { TripEntry, TripsState } from "@/types/trips";

export interface OpenTrip {
  entry: TripEntry;
  trip: Trip;
}

interface TripSlotProps {
  entry: TripEntry;
  onActivity: () => void;
  onChange: (id: string, trip: Trip | null) => void;
}

/**
 * Keeps one trip loaded, in a component of its own. So every trip only ever
 * knows its own file, and can't be saved into another's.
 */
const TripSlot = memo(function TripSlot({ entry: { id, file }, onActivity, onChange }: TripSlotProps) {
  const trip = useTrip(onActivity, file);
  useLayoutEffect(() => {
    if (trip.settled) onChange(id, trip);
  });
  useEffect(() => () => onChange(id, null), [id, onChange]);
  return null;
});

/** Every trip. Japan is the first one, and keeps the file it always had. */
export function useTrips(onActivity: () => void) {
  const japan = useTrip(onActivity, JAPAN_ENTRY.file);
  const { state, settled: listed, update } = usePersistedState<TripsState>({
    fileName: "trips.json",
    createInitial: emptyTrips,
    isValid: (s) => s.version === 1 && Array.isArray(s.trips) && s.trips.every((t) => t.id && t.file),
  });
  const undo = useUndo();
  const today = useTodayKey();

  /** Trip files on this device. Null until known. A trip in the list may still have to be synced. */
  const [files, setFiles] = useState<string[] | null>(null);
  const addFile = useCallback((file: string) => setFiles((prev) => [...new Set([...(prev ?? []), file])]), []);
  useEffect(
    () =>
      onFileChange(({ path, next }) => {
        const file = path.replace(/^data\//, "");
        if (next !== null && tripIdOf(file)) addFile(file);
      }),
    [addFile],
  );

  // Once at the start: a trip that arrives later comes with its place in the list
  const checkedRef = useRef(false);
  useEffect(() => {
    if (!listed || checkedRef.current) return;
    checkedRef.current = true;
    void (async () => {
      const found = (await storage.listJson("trip-")).filter((file) => tripIdOf(file));
      const lost = await Promise.all(
        missingEntries(found, state.trips).map(async (id): Promise<TripEntry> => {
          const trip = await storage.readJson<TripState>(tripFile(id));
          return { id, file: tripFile(id), name: trip?.tripName ?? "Trip", ...tripDates(trip?.days ?? []), color: tripColor(id), addedAt: 0 };
        }),
      );
      const japanListed = state.trips.some((t) => t.id === JAPAN_ENTRY.id);
      if (lost.length > 0 || !japanListed) {
        update((prev) => ({
          ...prev,
          trips: [...(japanListed ? [] : [JAPAN_ENTRY]), ...prev.trips, ...lost.filter((l) => !prev.trips.some((t) => t.id === l.id))],
        }));
      }
      setFiles((prev) => [...new Set([...(prev ?? []), ...found])]);
    })().catch((error) => {
      console.error("Couldn't look for trips", error);
      setFiles((prev) => prev ?? []);
    });
  }, [listed, state.trips, update]);

  const [loaded, setLoaded] = useState<Record<string, Trip>>({});
  const onChange = useCallback((id: string, trip: Trip | null) => {
    setLoaded((prev) => {
      if (trip) return { ...prev, [id]: trip };
      const { [id]: _, ...rest } = prev;
      return rest;
    });
  }, []);

  const shownEntries = state.trips.filter((t) => t.deletedAt === undefined);
  const toLoad = shownEntries.filter((t) => t.id !== JAPAN_ENTRY.id && files?.includes(t.file));
  const open: OpenTrip[] = shownEntries.flatMap((entry) => {
    const trip = entry.id === JAPAN_ENTRY.id ? japan : loaded[entry.id];
    return trip ? [{ entry, trip }] : [];
  });
  const fallback: OpenTrip = open[0] ?? { entry: JAPAN_ENTRY, trip: japan };

  // Stays true: a trip that arrives later shouldn't stop the sync that brought it
  const [settled, setSettled] = useState(false);
  if (!settled && listed && japan.settled && files !== null && toLoad.every((t) => loaded[t.id])) setSettled(true);

  const activeId = activeTripId(open.map((t) => ({ id: t.entry.id, days: t.trip.state.days })), today);
  const active = open.find((t) => t.entry.id === activeId) ?? fallback;
  /** Until another one is picked, the trip that counts now */
  const [pickedId, setPickedId] = useState<string | null>(null);
  const shown = open.find((t) => t.entry.id === pickedId) ?? active;

  const change = useCallback(
    (id: string, edit: (entry: TripEntry) => TripEntry) =>
      update((prev) => ({ ...prev, trips: prev.trips.map((t) => (t.id === id ? edit(t) : t)) })),
    [update],
  );

  const create = useCallback(
    async (input: Omit<NewTrip, "rate">) => {
      const rates = await refreshFxIfStale();
      const trip = blankTrip({ ...input, rate: input.currency === "USD" ? 1 : (rates?.rates[input.currency] ?? rateOf({ ...input, jpyPerUsd: 0 })) });
      const id = makeId("t");
      const file = tripFile(id);
      // The trip before its place in the list, so the list never points to nothing
      await storage.writeJson(file, trip);
      addFile(file);
      update((prev) => ({
        ...prev,
        trips: [...prev.trips, { id, file, name: trip.tripName, ...tripDates(trip.days), color: tripColor(id), addedAt: Date.now() }],
      }));
      setPickedId(id);
    },
    [addFile, update],
  );

  const restore = useCallback((id: string) => change(id, ({ deletedAt: _, ...entry }) => entry), [change]);

  /** Only hides it. Its file stays, as deleted files would come back with a sync. */
  const remove = useCallback(
    ({ entry, trip }: OpenTrip) => {
      change(entry.id, (t) => ({ ...t, name: trip.state.tripName, ...tripDates(trip.state.days), deletedAt: Date.now() }));
      undo(trip.state.tripName, () => restore(entry.id));
    },
    [change, restore, undo],
  );

  // The latest trips, without making the live feeds start over whenever one changes
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  });
  const ratesRef = useRef<CachedRates | null>(null);
  const syncRates = useCallback((cache: CachedRates | null) => {
    ratesRef.current = cache ?? ratesRef.current;
    for (const { trip } of openRef.current) {
      const { currency } = placeOf(trip.state);
      trip.syncFxRate(currency === "USD" ? 1 : cache?.rates[currency]);
    }
  }, []);

  // The rates may be in before every trip is
  const openCount = open.length;
  useEffect(() => {
    if (settled) syncRates(ratesRef.current);
  }, [settled, openCount, syncRates]);

  const slots: ReactNode = toLoad.map((entry) => <TripSlot key={entry.id} entry={entry} onActivity={onActivity} onChange={onChange} />);
  const deleted = useMemo(
    () => state.trips.filter((t) => t.deletedAt !== undefined).sort((a, b) => b.deletedAt! - a.deletedAt!),
    [state.trips],
  );

  return {
    settled,
    open,
    deleted,
    /** In the list, but its file hasn't been synced to this device yet */
    waiting: files === null ? [] : shownEntries.filter((t) => t.id !== JAPAN_ENTRY.id && !files.includes(t.file)),
    allIds: state.trips.map((t) => t.id),
    active,
    shown,
    /** Null goes back to the trip that counts now */
    show: setPickedId,
    create,
    remove,
    restore,
    syncRates,
    slots,
  };
}

export type Trips = ReturnType<typeof useTrips>;
