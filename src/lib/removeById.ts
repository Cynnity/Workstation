/** Removes an item and remembers how to put it back where it was. */
export function removeById<T extends { id: string }>(list: T[], id: string) {
  const index = list.findIndex((item) => item.id === id);
  const removed = index === -1 ? null : list[index];
  return {
    removed,
    rest: removed ? list.filter((item) => item.id !== id) : list,
    /** The list may have changed since; an item that is back already is left alone. */
    restore: (current: T[]): T[] => {
      if (!removed || current.some((item) => item.id === id)) return current;
      return [...current.slice(0, index), removed, ...current.slice(index)];
    },
  };
}
