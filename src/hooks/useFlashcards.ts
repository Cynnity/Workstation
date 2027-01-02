import { useMemo } from "react";
import { useUndo } from "@/components/ToastProvider";
import { usePersistedState } from "@/hooks/usePersistedState";
import { flashcardPictures, mergeCards, tidy, type CardText } from "@/lib/flashcards";
import { makeId } from "@/lib/id";
import { removeById } from "@/lib/removeById";
import type {
  CardProgress,
  Flashcard,
  FlashcardFolder,
  FlashcardProgressState,
  FlashcardSet,
  FlashcardsState,
  SetProgress,
} from "@/types/flashcards";

type SetDetails = Partial<Omit<FlashcardSet, "id" | "cards" | "createdAt">>;

/** Changes the record with this id, or adds it. */
function patchIn<T extends { id: string; updatedAt: number }>(list: T[], id: string, patch: Partial<T>): T[] {
  const updatedAt = Date.now();
  return list.some((r) => r.id === id)
    ? list.map((r) => (r.id === id ? { ...r, ...patch, updatedAt } : r))
    : [...list, { ...patch, id, updatedAt } as T];
}

/** Flashcard sets and folders, and what you know of them. `onStudy` runs for every answer, with how many there were in this session. */
export function useFlashcards(onStudy: (sessionId: string, cards: number) => void) {
  const library = usePersistedState<FlashcardsState>({
    fileName: "flashcards.json",
    createInitial: () => ({ version: 1, updatedAt: 0, folders: [], sets: [] }),
    isValid: (s) => s.version === 1 && Array.isArray(s.folders) && Array.isArray(s.sets),
  });
  const study = usePersistedState<FlashcardProgressState>({
    fileName: "flashcard-progress.json",
    createInitial: () => ({ version: 1, updatedAt: 0, cards: [], sets: [] }),
    isValid: (s) => s.version === 1 && Array.isArray(s.cards) && Array.isArray(s.sets),
  });
  const undo = useUndo();
  const { update } = library;
  const { update: updateProgress } = study;

  const actions = useMemo(() => {
    const changeSet = (id: string, change: (set: FlashcardSet) => FlashcardSet) =>
      update((prev) => ({ ...prev, sets: prev.sets.map((s) => (s.id === id ? change(s) : s)) }));

    return {
      createSet(details: SetDetails & { title: string }, texts: CardText[] = []): string {
        const id = makeId("set");
        const { cards } = mergeCards(id, [], texts);
        update((prev) => ({ ...prev, sets: [...prev.sets, { ...details, id, cards, createdAt: Date.now() }] }));
        return id;
      },
      updateSet: (id: string, details: SetDetails) => changeSet(id, (s) => ({ ...s, ...details })),
      /** Also forgets what you know of its cards, so ask first. */
      removeSet(set: FlashcardSet) {
        const ids = new Set(set.cards.map((c) => c.id));
        update((prev) => ({ ...prev, sets: prev.sets.filter((s) => s.id !== set.id) }));
        updateProgress((prev) => ({
          ...prev,
          cards: prev.cards.filter((c) => !ids.has(c.id)),
          sets: prev.sets.filter((s) => s.id !== set.id),
        }));
        void flashcardPictures.remove(set.cards.flatMap((c) => c.picture ?? []));
      },
      importInto: (setId: string, texts: CardText[]) =>
        changeSet(setId, (s) => ({ ...s, cards: mergeCards(setId, s.cards, texts).cards })),

      /** Changes the card with this id, or adds a new one. */
      saveCard: (setId: string, { id, term, definition, picture }: Omit<Flashcard, "id"> & { id?: string }) =>
        changeSet(setId, (s) => {
          const card: Flashcard = {
            id: id ?? makeId("card"),
            term: tidy(term),
            definition: tidy(definition),
            ...(picture && { picture }),
          };
          return { ...s, cards: id ? s.cards.map((c) => (c.id === id ? card : c)) : [...s.cards, card] };
        }),
      /** Adds a card made from something else, whose id says what. Made twice, it only changes. */
      putCard: (setId: string, card: CardText & { id: string }) =>
        changeSet(setId, (s) => {
          const old = s.cards.find((c) => c.id === card.id);
          const next: Flashcard = { ...old, id: card.id, term: tidy(card.term), definition: tidy(card.definition) };
          return { ...s, cards: old ? s.cards.map((c) => (c === old ? next : c)) : [...s.cards, next] };
        }),
      removeCard(setId: string, card: Flashcard) {
        const ids = card.picture ? [card.picture] : [];
        const pictures = flashcardPictures.load(ids);
        const cleared = pictures.then(() => flashcardPictures.remove(ids));
        changeSet(setId, (s) => {
          const { rest, restore } = removeById(s.cards, card.id);
          undo(card.term, () => {
            // The picture first, so it's there when the card shows up again
            void cleared
              .then(async () => flashcardPictures.save(await pictures))
              .finally(() => changeSet(setId, (now) => ({ ...now, cards: restore(now.cards) })));
          });
          return { ...s, cards: rest };
        });
      },

      saveFolder(details: Omit<FlashcardFolder, "id">, id?: string): string {
        const folder = { ...details, id: id ?? makeId("folder") };
        update((prev) => ({
          ...prev,
          folders: id ? prev.folders.map((f) => (f.id === id ? folder : f)) : [...prev.folders, folder],
        }));
        return folder.id;
      },
      /** Its sets stay, outside of any folder. */
      removeFolder: (id: string) =>
        update((prev) => {
          const { removed, rest, restore } = removeById(prev.folders, id);
          const inside = new Set(prev.sets.filter((s) => s.folderId === id).map((s) => s.id));
          if (removed) {
            undo(removed.name, () =>
              update((now) => ({
                ...now,
                folders: restore(now.folders),
                sets: now.sets.map((s) => (inside.has(s.id) && !s.folderId ? { ...s, folderId: id } : s)),
              })),
            );
          }
          return {
            ...prev,
            folders: rest,
            sets: prev.sets.map(({ folderId, ...s }) => (folderId && folderId !== id ? { ...s, folderId } : s)),
          };
        }),

      patchCard: (id: string, patch: Partial<CardProgress>) =>
        updateProgress((prev) => ({ ...prev, cards: patchIn(prev.cards, id, patch) })),
      /** Puts a card's progress back to what it was, for Undo. */
      restoreCard: (id: string, before: CardProgress | undefined) =>
        updateProgress((prev) => ({
          ...prev,
          cards: prev.cards.map((c) => (c.id === id ? { ...before, id, updatedAt: Date.now() } : c)),
        })),
      /** Starts Flashcards or Learn over for these cards. */
      forget: (ids: string[], what: "known" | "learn") =>
        updateProgress((prev) => {
          const chosen = new Set(ids);
          return {
            ...prev,
            cards: prev.cards.map((c) =>
              chosen.has(c.id) && c[what] !== undefined ? { ...c, [what]: undefined, updatedAt: Date.now() } : c,
            ),
          };
        }),
      patchSetProgress: (id: string, patch: Partial<SetProgress>) =>
        updateProgress((prev) => ({ ...prev, sets: patchIn(prev.sets, id, patch) })),
      setNewPerDay: (newPerDay: number) => updateProgress((prev) => ({ ...prev, newPerDay })),
    };
  }, [update, updateProgress, undo]);

  const progress = study.state;
  const cardProgress = useMemo(() => new Map(progress.cards.map((c) => [c.id, c])), [progress.cards]);

  return {
    sets: library.state.sets,
    folders: library.state.folders,
    progress,
    /** What you know of each card, by its id */
    cardProgress,
    settled: library.settled && study.settled,
    onStudy,
    ...actions,
  };
}

export type Flashcards = ReturnType<typeof useFlashcards>;
