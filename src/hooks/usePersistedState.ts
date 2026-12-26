import { useCallback, useEffect, useRef, useState } from "react";
import { storage } from "@/lib/storage";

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
 * - Updaters run exactly once and saving happens outside React's render phase.
 */
export function usePersistedState<T extends { updatedAt: number }>(
  options: PersistedStateOptions<T>,
) {
  const optionsRef = useRef(options);
  const [state, setState] = useState<T>(options.createInitial);
  const [hydrated, setHydrated] = useState(false);
  const latestRef = useRef(state);
  const hydratedRef = useRef(false);
  const waitingRef = useRef<Updater<T>[]>([]);

  const save = useCallback((next: T) => {
    const { fileName } = optionsRef.current;
    storage.writeJson(fileName, next).catch((err) => {
      console.warn(`[storage] Failed to save ${fileName}:`, err);
    });
  }, []);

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
      if (shouldSave) save(next);
      if (seeded) await onSeed?.();
    }

    hydrate().catch((err) => {
      console.warn(`[storage] Failed to seed ${fileName}:`, err);
    });
    return () => {
      cancelled = true;
    };
  }, [save]);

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
      save(next);
    },
    [save],
  );

  return { state, hydrated, update };
}
