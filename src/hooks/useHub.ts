import { useCallback, useMemo } from "react";
import { useUndo } from "@/components/ToastProvider";
import { getTodayDateKey } from "@/config/widgets";
import { usePersistedState } from "@/hooks/usePersistedState";
import { moveLink } from "@/lib/hub";
import { makeId } from "@/lib/id";
import { removeById } from "@/lib/removeById";
import type { HubClass, HubLink, HubState, MeProfile, WifiNetwork, Wish } from "@/types/hub";

type ListName = "links" | "classes" | "wishes" | "wifi";
type Entry = { id: string };

/** The user's links, classes, wish list, public page and guest Wi-Fi. */
export function useHub() {
  const { state, settled, update } = usePersistedState<HubState>({
    fileName: "hub.json",
    createInitial: () => ({ version: 1, updatedAt: 0, links: [], classes: [], wishes: [] }),
    isValid: (s) =>
      s.version === 1 && [s.links, s.classes, s.wishes].every(Array.isArray),
  });
  const undo = useUndo();

  const actions = useMemo(() => {
    /** Changes the entry with this id, or adds a new one. */
    const save = <T extends Entry>(list: ListName, prefix: string) =>
      (details: Omit<T, "id">, id?: string) =>
        update((prev) => {
          const entries = (prev[list] ?? []) as Entry[];
          return {
            ...prev,
            [list]: id
              ? entries.map((e) => (e.id === id ? { ...details, id } : e))
              : [...entries, { ...details, id: makeId(prefix) }],
          };
        });
    const remove = (list: ListName, id: string) =>
      update((prev) => {
        const { removed, rest, restore } = removeById(
          (prev[list] ?? []) as (Entry & { title?: string; name?: string })[],
          id,
        );
        if (removed) {
          undo(removed.title ?? removed.name ?? "", () =>
            update((now) => ({ ...now, [list]: restore((now[list] ?? []) as Entry[]) })),
          );
        }
        return { ...prev, [list]: rest };
      });
    return {
      saveLink: save<HubLink>("links", "link"),
      saveClass: save<HubClass>("classes", "class"),
      saveWish: save<Wish>("wishes", "wish"),
      saveWifi: save<WifiNetwork>("wifi", "wifi"),
      saveMe: (me: MeProfile | null) => update((prev) => ({ ...prev, me })),
      remove,
    };
  }, [update, undo]);

  const move = useCallback(
    (id: string, step: 1 | -1) =>
      update((prev) => ({ ...prev, links: moveLink(prev.links, id, step) })),
    [update],
  );
  const toggleGot = useCallback(
    (id: string) =>
      update((prev) => ({
        ...prev,
        wishes: prev.wishes.map((w) => {
          if (w.id !== id) return w;
          const { gotOn, ...open } = w;
          return gotOn ? open : { ...open, gotOn: getTodayDateKey() };
        }),
      })),
    [update],
  );

  return { ...state, settled, ...actions, move, toggleGot };
}

export type Hub = ReturnType<typeof useHub>;
