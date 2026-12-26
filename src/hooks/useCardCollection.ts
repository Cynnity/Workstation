import { useCallback, useEffect, useRef, useState } from "react";
import { useToast } from "@/components/ToastProvider";
import { getTodayDateKey } from "@/config/widgets";
import { usePersistedState } from "@/hooks/usePersistedState";
import {
  addQuotes,
  hasSameDetails,
  isSameCopy,
  priceKey,
  recordValue,
} from "@/lib/cards";
import { getSetting, setSetting } from "@/lib/db";
import { makeId } from "@/lib/id";
import { removeById } from "@/lib/removeById";
import type { CardItem, CardQuote, CardsState, PriceBook } from "@/types/cards";

const PRICES_KEY = "cards.prices";
/** Every source updates its prices once a day */
const MAX_AGE_MS = 12 * 3_600_000;
const RETRY_MS = 10 * 60_000;

export type NewCard = Omit<CardItem, "id" | "addedAt">;

export function useCardCollection(onActivity?: () => void) {
  const { state, settled, update } = usePersistedState<CardsState>({
    fileName: "cards.json",
    createInitial: () => ({ version: 1, updatedAt: 0, cards: [], history: [] }),
    isValid: (stored) =>
      stored.version === 1 &&
      Array.isArray(stored.cards) &&
      Array.isArray(stored.history),
  });
  const { undo } = useToast();
  const [book, setBook] = useState<PriceBook>({});
  const [bookLoaded, setBookLoaded] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  /** How many prices the last refresh couldn't get */
  const [failed, setFailed] = useState(0);
  const bookRef = useRef(book);
  const cardsRef = useRef(state.cards);
  const busyRef = useRef(false);
  const triedAtRef = useRef(0);
  cardsRef.current = state.cards;

  useEffect(() => {
    getSetting<PriceBook>(PRICES_KEY, {})
      .then((saved) => {
        bookRef.current = { ...saved, ...bookRef.current };
        setBook(bookRef.current);
      })
      .finally(() => setBookLoaded(true));
  }, []);

  const saveQuotes = useCallback((quotes: CardQuote[]) => {
    if (quotes.length === 0) return;
    bookRef.current = addQuotes(bookRef.current, quotes, getTodayDateKey());
    setBook(bookRef.current);
    void setSetting(PRICES_KEY, bookRef.current);
  }, []);

  /**
   * Changes the list and notes today's total with it. Only edits and price
   * updates made here do that: reacting to synced data as well would have two
   * devices with slightly different prices correct each other forever.
   */
  const change = useCallback(
    (edit: (cards: CardItem[]) => CardItem[]) =>
      update((prev) => {
        const cards = edit(prev.cards);
        const next = cards === prev.cards ? prev : { ...prev, cards };
        return recordValue(next, bookRef.current, getTodayDateKey());
      }),
    [update],
  );

  const refresh = useCallback(
    async (onlyStale = false) => {
      const wanted = new Map(
        cardsRef.current
          .filter((card) => {
            const at = bookRef.current[priceKey(card)]?.at ?? 0;
            return !onlyStale || Date.now() - at > MAX_AGE_MS;
          })
          .map((card) => [priceKey(card), card]),
      );
      if (busyRef.current || wanted.size === 0) return;
      busyRef.current = true;
      triedAtRef.current = Date.now();
      const total = wanted.size;
      setProgress({ done: 0, total });
      try {
        const { fetchQuotes } = await import("@/lib/cardSources");
        const result = await fetchQuotes([...wanted.values()], (done) =>
          setProgress({ done, total }),
        );
        setFailed(result.failed);
        saveQuotes(result.quotes);
        // New sets often get their pictures some weeks after their cards
        const images = new Map(
          result.quotes
            .filter((q) => q.card.image)
            .map((q) => [priceKey(q.card), q.card]),
        );
        change((cards) => {
          if (!cards.some((c) => !c.image && images.has(priceKey(c)))) return cards;
          return cards.map((c) => {
            const found = c.image ? undefined : images.get(priceKey(c));
            return found
              ? { ...c, image: found.image, imageLarge: found.imageLarge }
              : c;
          });
        });
      } catch {
        setFailed(total);
      } finally {
        busyRef.current = false;
        setProgress(null);
      }
    },
    [change, saveQuotes],
  );

  // Prices age while an installed app stays open, so look again on return
  const ready = settled && bookLoaded;
  const count = state.cards.length;
  useEffect(() => {
    if (!ready || count === 0) return;
    const check = () => {
      if (
        document.visibilityState === "visible" &&
        navigator.onLine &&
        Date.now() - triedAtRef.current > RETRY_MS
      ) {
        void refresh(true);
      }
    };
    check();
    document.addEventListener("visibilitychange", check);
    window.addEventListener("online", check);
    return () => {
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("online", check);
    };
  }, [ready, count, refresh]);

  const addCards = useCallback(
    (added: { card: NewCard; quote?: CardQuote }[]) => {
      saveQuotes(added.flatMap(({ quote }) => quote ?? []));
      const now = Date.now();
      const items = added.map(
        ({ card }): CardItem => ({ ...card, id: makeId("card"), addedAt: now }),
      );
      change((cards) => {
        const next = [...cards];
        for (const item of items) {
          const at = next.findIndex((c) => isSameCopy(c, item));
          if (at === -1) next.unshift(item);
          else next[at] = { ...next[at], qty: next[at].qty + item.qty };
        }
        return next;
      });
      onActivity?.();
    },
    [change, onActivity, saveQuotes],
  );

  const addCard = useCallback(
    (card: NewCard, quote?: CardQuote) => addCards([{ card, quote }]),
    [addCards],
  );

  const updateCard = useCallback(
    (id: string, patch: Partial<CardItem>) =>
      change((cards) => cards.map((c) => (c.id === id ? { ...c, ...patch } : c))),
    [change],
  );

  const removeCard = useCallback(
    (id: string) => {
      const { removed, restore } = removeById(cardsRef.current, id);
      if (!removed) return;
      change((cards) => cards.filter((c) => c.id !== id));
      undo(removed.name, () => change(restore));
    },
    [change, undo],
  );

  /** Leaves out cards that are here already, so a file can be imported twice. */
  const importCards = useCallback(
    (incoming: NewCard[]): number => {
      const fresh = incoming.filter(
        (card) => !cardsRef.current.some((c) => hasSameDetails(c, card)),
      );
      if (fresh.length > 0) {
        change((cards) => [
          ...fresh.map((card) => ({
            ...card,
            id: makeId("card"),
            addedAt: Date.now(),
          })),
          ...cards,
        ]);
        triedAtRef.current = 0;
      }
      return fresh.length;
    },
    [change],
  );

  return {
    cards: state.cards,
    history: state.history,
    book,
    settled,
    progress,
    failed,
    refresh,
    addCard,
    addCards,
    updateCard,
    removeCard,
    importCards,
  };
}

export type CardCollection = ReturnType<typeof useCardCollection>;
