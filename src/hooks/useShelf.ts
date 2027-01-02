import { useCallback } from "react";
import { useUndo } from "@/components/ToastProvider";
import { usePersistedState } from "@/hooks/usePersistedState";
import { usePictures } from "@/hooks/usePictures";
import { makeId } from "@/lib/id";
import { removePictures } from "@/lib/pictures";
import { removeById } from "@/lib/removeById";
import { addBooks, addVolumes, deleteSeries, emptyShelf, languageName, shelfPhotos, type NewBooks, type NewVolumes } from "@/lib/shelf";
import type { MangaSeries, MangaVolume, MerchItem, ShelfState } from "@/types/shelf";

export type MerchInput = Omit<MerchItem, "id" | "addedAt"> & { id?: string };

/** Manga and merch you own, in `data/shelf.json`. */
export function useShelf(onActivity?: () => void) {
  const { state, settled, update } = usePersistedState<ShelfState>({
    fileName: "shelf.json",
    createInitial: emptyShelf,
    isValid: (s) => s.version === 1 && Array.isArray(s.series) && Array.isArray(s.volumes) && Array.isArray(s.merch),
  });
  const undo = useUndo();

  const add = useCallback(
    (books: NewBooks) => {
      update((prev) => addBooks(prev, books).state);
      onActivity?.();
    },
    [update, onActivity],
  );
  const addTo = useCallback((volumes: NewVolumes) => update((prev) => addVolumes(prev, volumes)), [update]);

  const saveSeries = useCallback(
    (id: string, patch: Partial<Omit<MangaSeries, "id">>) =>
      update((prev) => ({ ...prev, series: prev.series.map((s) => (s.id === id ? { ...s, ...patch } : s)) })),
    [update],
  );

  const removeSeries = useCallback(
    (series: MangaSeries) => {
      const putBack = removePictures(shelfPhotos, series.photo ? [series.photo] : []);
      update((prev) => {
        const { removed, state: next, restore } = deleteSeries(prev, series.id);
        if (removed) undo(removed.title, () => void putBack().finally(() => update(restore)));
        return next;
      });
    },
    [update, undo],
  );

  const saveVolume = useCallback(
    (id: string, patch: Partial<Omit<MangaVolume, "id">>) =>
      update((prev) => ({ ...prev, volumes: prev.volumes.map((v) => (v.id === id ? { ...v, ...patch } : v)) })),
    [update],
  );

  const removeVolume = useCallback(
    (id: string) =>
      update((prev) => {
        const { removed, rest, restore } = removeById(prev.volumes, id);
        if (removed) {
          undo(`Volume ${removed.number} in ${languageName(removed.language)}`, () =>
            update((now) => ({ ...now, volumes: restore(now.volumes) })),
          );
        }
        return { ...prev, volumes: rest };
      }),
    [update, undo],
  );

  /** Adds the item, or changes the one with the same id. */
  const saveMerch = useCallback(
    (input: MerchInput) =>
      update((prev) => {
        const old = prev.merch.find((m) => m.id === input.id);
        const item: MerchItem = { ...input, id: input.id ?? makeId("merch"), addedAt: old?.addedAt ?? Date.now() };
        return { ...prev, merch: old ? prev.merch.map((m) => (m.id === item.id ? item : m)) : [...prev.merch, item] };
      }),
    [update],
  );

  const removeMerch = useCallback(
    (item: MerchItem) => {
      const putBack = removePictures(shelfPhotos, item.photo ? [item.photo] : []);
      update((prev) => {
        const { removed, rest, restore } = removeById(prev.merch, item.id);
        if (removed) {
          undo(removed.name, () => void putBack().finally(() => update((now) => ({ ...now, merch: restore(now.merch) }))));
        }
        return { ...prev, merch: rest };
      });
    },
    [update, undo],
  );

  return { state, settled, add, addTo, saveSeries, removeSeries, saveVolume, removeVolume, saveMerch, removeMerch };
}

export type Shelf = ReturnType<typeof useShelf>;

/** Your own photos of these, by photo id. Ones not synced yet are missing. */
export const useShelfPhotos = (items: { photo?: string }[]) => usePictures(shelfPhotos, items.flatMap((i) => i.photo ?? []));
