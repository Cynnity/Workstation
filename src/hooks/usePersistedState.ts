import { useCallback, useEffect, useRef, useState } from "react";
import { storage } from "@/lib/storage";
import { onFileChange, type FileChange } from "@/lib/sync/fileEvents";
import { isEqual, mergeJson, serializeJson } from "@/lib/sync/merge";

type Updater<T> = (prev: T) => T;

interface PersistedStateOptions<T> {
  /** File under `data/`, e.g. "budget.json" */
  fileName: string;
  createInitial: () => T;
  isValid: (stored: T) => boolean;
  /** Runs once when no saved file exists and the initial state was written. */
  onSeed?: () => Promise<void>;
}

/**
 * State mirrored to `data/<fileName>`.
 *
 * - Updates made before the saved file has loaded are replayed on top of it, so
 *   a quick early edit can never overwrite saved data with starter data.
 * - Changes from a sync or another window are merged into the current state.
 * - Updaters run exactly once and saving happens outside React's render phase.
 */
export function usePersistedState<T extends { updatedAt: number }>(
  options: PersistedStateOptions<T>,
) {
  const optionsRef = useRef(options);
  const [state, setState] = useState<T>(options.createInitial);
  const [hydrated, setHydrated] = useState(false);
  const [settled, setSettled] = useState(false);
  const latestRef = useRef(state);
  const hydratedRef = useRef(false);
  const waitingRef = useRef<Updater<T>[]>([]);
  const waitingChangesRef = useRef<FileChange[]>([]);

  const save = useCallback(async (next: T) => {
    const { fileName } = optionsRef.current;
    try {
      await storage.writeJson(fileName, next);
    } catch (err) {
      console.warn(`[storage] Failed to save ${fileName}:`, err);
    }
  }, []);

  const adopt = useCallback(
    ({ previous, next }: FileChange) => {
      if (next === null) return;
      const incoming = JSON.parse(next) as T;
      const merged = mergeJson(
        previous === null ? undefined : JSON.parse(previous),
        latestRef.current,
        incoming,
      ) as T;
      if (!optionsRef.current.isValid(merged)) return;
      latestRef.current = merged;
      setState(merged);
      if (!isEqual(merged, incoming)) void save(merged);
    },
    [save],
  );

  useEffect(
    () =>
      onFileChange((change) => {
        if (change.path !== `data/${optionsRef.current.fileName}`) return;
        if (hydratedRef.current) adopt(change);
        else waitingChangesRef.current.push(change);
      }),
    [adopt],
  );

  useEffect(() => {
    let cancelled = false;
    const { fileName, createInitial, isValid, onSeed } = optionsRef.current;

    async function hydrate() {
      let next = latestRef.current;
      let shouldSave = false;
      let seeded = false;
      try {
        const stored = await storage.readJson<T>(fileName);
        if (cancelled) return;
        if (stored && isValid(stored)) {
          next = stored;
        } else {
          // Unreadable data is set aside instead of being silently replaced
          if (stored) await storage.writeJson(`invalid-${fileName}`, stored);
          next = createInitial();
          shouldSave = true;
          seeded = !stored;
          if (seeded) {
            await storage.markAsStarter(`data/${fileName}`, serializeJson(next));
          }
        }
      } catch (err) {
        console.warn(`[storage] Failed to load ${fileName}:`, err);
      }
      if (cancelled) return;

      if (waitingRef.current.length > 0) {
        next = waitingRef.current.reduce((acc, update) => update(acc), next);
        next = { ...next, updatedAt: Date.now() };
        waitingRef.current = [];
        shouldSave = true;
      }
      latestRef.current = next;
      hydratedRef.current = true;
      setState(next);
      setHydrated(true);
      const saved = shouldSave ? save(next) : null;
      waitingChangesRef.current.splice(0).forEach(adopt);
      await saved;
      if (seeded) await onSeed?.();
    }

    hydrate()
      .catch((err) => {
        console.warn(`[storage] Failed to seed ${fileName}:`, err);
      })
      .finally(() => {
        if (!cancelled) setSettled(true);
      });
    return () => {
      cancelled = true;
    };
  }, [adopt, save]);

  const update = useCallback(
    (updater: Updater<T>) => {
      if (!hydratedRef.current) {
        waitingRef.current.push(updater);
        return;
      }
      const prev = latestRef.current;
      const changed = updater(prev);
      if (changed === prev) return;
      const next = { ...changed, updatedAt: Date.now() };
      latestRef.current = next;
      setState(next);
      void save(next);
    },
    [save],
  );

  /** `settled` also waits until starter data has been written to storage */
  return { state, hydrated, settled, update };
}
