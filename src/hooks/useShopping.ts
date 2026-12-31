import { useCallback, useEffect, useState } from "react";
import { useUndo } from "@/components/ToastProvider";
import { usePersistedState } from "@/hooks/usePersistedState";
import { makeId } from "@/lib/id";
import { removeById } from "@/lib/removeById";
import { shoppingPhotos } from "@/lib/shopping";
import { onFileChange } from "@/lib/sync/fileEvents";
import type { ShoppingItem, ShoppingState } from "@/types/shopping";

export function useShopping() {
  const { state, settled, update } = usePersistedState<ShoppingState>({
    fileName: "shopping.json",
    createInitial: () => ({ version: 1, updatedAt: 0, items: [] }),
    isValid: (s) => s.version === 1 && Array.isArray(s.items),
  });
  const undo = useUndo();
  const { items } = state;

  /** Adds the item, or changes the one with the same id. */
  const save = useCallback(
    (input: Omit<ShoppingItem, "id" | "createdAt"> & { id?: string }) =>
      update((prev) => {
        const old = prev.items.find((i) => i.id === input.id);
        const item: ShoppingItem = {
          ...input,
          id: old?.id ?? makeId("buy"),
          createdAt: old?.createdAt ?? Date.now(),
        };
        return {
          ...prev,
          items: old ? prev.items.map((i) => (i.id === item.id ? item : i)) : [...prev.items, item],
        };
      }),
    [update],
  );

  const remove = useCallback(
    (id: string) => {
      const photo = items.find((i) => i.id === id)?.photo;
      const pictures = shoppingPhotos.load(photo ? [photo] : []);
      const cleared = pictures.then(() => shoppingPhotos.remove(photo ? [photo] : []));
      update((prev) => {
        const { removed, rest, restore } = removeById(prev.items, id);
        if (removed) {
          undo(removed.name, () => {
            // The photo first, so it's there when the item shows up again
            void cleared
              .then(async () => shoppingPhotos.save(await pictures))
              .finally(() => update((now) => ({ ...now, items: restore(now.items) })));
          });
        }
        return { ...prev, items: rest };
      });
    },
    [items, update, undo],
  );

  return { items, settled, save, remove };
}

export type Shopping = ReturnType<typeof useShopping>;

/** The photos of these items, by photo id. Ones not synced yet are missing. */
export function useShoppingPhotos(items: ShoppingItem[]): Record<string, string> {
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const ids = items.flatMap((i) => i.photo ?? []).join(",");
  useEffect(() => {
    let current = true;
    const load = () =>
      void shoppingPhotos.load(ids ? ids.split(",") : []).then((found) => {
        if (current) setPhotos(Object.fromEntries(found.map((p) => [p.id, p.image])));
      });
    load();
    const stop = onFileChange(({ path }) => shoppingPhotos.isFile(path) && load());
    return () => {
      current = false;
      stop();
    };
  }, [ids]);
  return photos;
}
