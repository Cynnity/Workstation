import { useCallback, useEffect, useRef, useState } from "react";
import { matchFinish, type CardRequest } from "@/lib/cardImport";
import { getSetting, setSetting } from "@/lib/db";
import { makeId } from "@/lib/id";
import type { SearchResult } from "@/lib/cardSources";
import type { CardQuote } from "@/types/cards";

const STAGED_KEY = "cards.staged";
const BATCH = 60;
const MAX_CHOICES = 24;

export interface StagedCard extends CardRequest {
  id: string;
  status: "looking" | "ready" | "choose" | "missing" | "failed";
  choices?: SearchResult[];
  quote?: CardQuote;
  finish?: string;
}

function resolve(row: StagedCard, results: SearchResult[] | null): StagedCard {
  if (results === null) return { ...row, status: "failed" };
  if (results.length === 0) return { ...row, status: "missing" };
  const quote = results.length === 1 ? results[0].quote : undefined;
  return quote
    ? {
        ...row,
        status: "ready",
        choices: undefined,
        quote,
        finish: matchFinish(row.finish, quote.finishes),
      }
    : { ...row, status: "choose", choices: results.slice(0, MAX_CHOICES) };
}

/** Cards typed or imported but not added yet. They survive a restart. */
export function useStagedCards() {
  const [rows, setRows] = useState<StagedCard[]>([]);
  const rowsRef = useRef(rows);
  const busyRef = useRef(false);

  const change = useCallback((edit: (rows: StagedCard[]) => StagedCard[]) => {
    rowsRef.current = edit(rowsRef.current);
    setRows(rowsRef.current);
    void setSetting(STAGED_KEY, rowsRef.current);
  }, []);

  const patch = useCallback(
    (id: string, update: (row: StagedCard) => StagedCard) =>
      change((all) => all.map((row) => (row.id === id ? update(row) : row))),
    [change],
  );

  const work = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    try {
      for (;;) {
        // Rows are listed newest first; look them up in the order they came
        const batch = rowsRef.current
          .filter((r) => r.status === "looking")
          .slice(-BATCH)
          .reverse();
        if (batch.length === 0) break;
        const { lookupCards } = await import("@/lib/cardSources");
        await lookupCards(
          batch.map((r) => r.want),
          (index, results) => patch(batch[index].id, (row) => resolve(row, results)),
        );
      }
    } catch {
      change((all) =>
        all.map((r) => (r.status === "looking" ? { ...r, status: "failed" } : r)),
      );
    } finally {
      busyRef.current = false;
    }
  }, [change, patch]);

  useEffect(() => {
    void getSetting<StagedCard[]>(STAGED_KEY, []).then((saved) => {
      if (saved.length === 0) return;
      const known = new Set(rowsRef.current.map((r) => r.id));
      rowsRef.current = [...rowsRef.current, ...saved.filter((r) => !known.has(r.id))];
      setRows(rowsRef.current);
      void work();
    });
  }, [work]);

  const add = useCallback(
    (requests: CardRequest[]) => {
      const added = requests.map(
        (r): StagedCard => ({ ...r, id: makeId("staged"), status: "looking" }),
      );
      change((all) => [...added.reverse(), ...all]);
      void work();
    },
    [change, work],
  );

  const choose = useCallback(
    async (id: string, result: SearchResult) => {
      if (result.quote) {
        patch(id, (row) => resolve(row, [result]));
        return;
      }
      const { choices } = rowsRef.current.find((r) => r.id === id) ?? {};
      patch(id, (row) => ({ ...row, status: "looking", choices: undefined }));
      try {
        const { fetchQuote } = await import("@/lib/cardSources");
        const quote = await fetchQuote(result.card);
        patch(id, (row) => resolve(row, [{ card: quote.card, quote }]));
      } catch {
        patch(id, (row) => ({ ...row, status: "choose", choices }));
      }
    },
    [patch],
  );

  const retryFailed = useCallback(() => {
    change((all) =>
      all.map((r) => (r.status === "failed" ? { ...r, status: "looking" } : r)),
    );
    void work();
  }, [change, work]);

  const remove = useCallback(
    (ids: string[]) => {
      const gone = new Set(ids);
      change((all) => all.filter((r) => !gone.has(r.id)));
    },
    [change],
  );

  return { rows, add, patch, choose, retryFailed, remove };
}

export type StagedCards = ReturnType<typeof useStagedCards>;
