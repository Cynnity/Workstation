import { parseAmount, parseCsv } from "@/lib/csvImport";
import { shiftDateKey } from "@/lib/when";
import {
  CARD_CONDITIONS,
  type CardGame,
  type CardItem,
  type CardQuote,
  type CardRef,
  type CardsState,
  type PriceBook,
} from "@/types/cards";

export const CARD_GAMES: { id: CardGame; label: string; color: string }[] = [
  { id: "pokemon", label: "Pokémon", color: "#d99b43" },
  { id: "riftbound", label: "Riftbound", color: "#5fa8c9" },
  { id: "magic", label: "Magic", color: "#a98fd1" },
];

const LOG_DAYS = 40;

export function priceKey(card: Pick<CardRef, "game" | "cardId">): string {
  return `${card.game}:${card.cardId}`;
}

/** "reverse-holofoil" → "Reverse holofoil" */
export function finishLabel(finish: string): string {
  const words = finish.replace(/-/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function unitPrice(item: CardItem, book: PriceBook): number | null {
  return item.customUsd ?? book[priceKey(item)]?.usd[item.finish] ?? null;
}

/** A wishlist card that costs no more than the user wants to pay. */
export const reachedTarget = (item: CardItem, price: number | null) =>
  item.targetUsd !== undefined && price !== null && price <= item.targetUsd;

export const plain = (text: string) =>
  text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** "004/102" → "4" */
export const trimNumber = (number: string) =>
  plain(number).split("/")[0].replace(/^([a-z]*)0+(?=\d)/, "$1");

/** Every word has to appear in the name or set, or be the card's number. */
export function matchesQuery(
  card: Pick<CardRef, "name" | "setName" | "number">,
  query: string,
): boolean {
  const text = plain(`${card.name} ${card.setName}`);
  const words = text.split(/[^a-z0-9]+/);
  const number = trimNumber(card.number);
  return plain(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => {
      const digits = word.replace(/^#/, "");
      if (/^\d+(\/\w+)?$/.test(digits)) {
        // "4/102" also names the size of the set, where the card shows one
        const size = digits.split("/")[1];
        const setSize = card.number.split("/")[1];
        const sizeFits = !size || !setSize || trimNumber(size) === trimNumber(setSize);
        return (trimNumber(digits) === number && sizeFits) || words.includes(digits);
      }
      return text.includes(word) || trimNumber(digits) === number;
    });
}

/** The part of a search that a name lookup can use. */
export function nameWord(query: string): string {
  const words = query.trim().split(/\s+/).filter((w) => !/^#?\d/.test(w));
  return words.find((w) => w.length >= 3) ?? words[0] ?? "";
}

/** Words that can be a card's number: "4/102", "#025", "TG05", "SWSH123" */
export const isNumberWord = (word: string) =>
  /^#?[a-z]{0,5}\d{1,4}[a-z*]?(\/\w+)?$/i.test(word);

export function numberWords(query: string): string[] {
  return query
    .trim()
    .split(/\s+/)
    .filter(isNumberWord)
    .map((word) => word.replace(/^#/, "").split("/")[0].toUpperCase());
}

export function addQuotes(
  book: PriceBook,
  quotes: CardQuote[],
  today: string,
  now = Date.now(),
): PriceBook {
  const next = { ...book };
  for (const quote of quotes) {
    const key = priceKey(quote.card);
    const log = (next[key]?.log ?? []).filter(([date]) => date !== today);
    next[key] = {
      at: now,
      usd: quote.usd,
      ...(quote.approx && { approx: true }),
      log: [...log, [today, quote.usd] as [string, Record<string, number>]].slice(
        -LOG_DAYS,
      ),
    };
  }
  return next;
}

export interface CardSummary {
  value: number;
  count: number;
  /** Cards that count as zero because nobody publishes a price for them */
  unpriced: number;
  /** Over the cards that have both a price and what was paid; null without any */
  gain: number | null;
  paid: number;
}

export function summarize(items: CardItem[], book: PriceBook): CardSummary {
  const sum: CardSummary = { value: 0, count: 0, unpriced: 0, gain: null, paid: 0 };
  for (const item of items) {
    if (item.wish) continue;
    sum.count += item.qty;
    const price = unitPrice(item, book);
    if (price === null) {
      sum.unpriced += item.qty;
      continue;
    }
    sum.value += price * item.qty;
    if (item.paidUsd !== undefined) {
      sum.paid += item.paidUsd * item.qty;
      sum.gain = (sum.gain ?? 0) + (price - item.paidUsd) * item.qty;
    }
  }
  return sum;
}

/**
 * Notes today's total. Skipped while a card's price has never been fetched on
 * this device, or the chart would show a drop that didn't happen.
 */
export function recordValue(
  state: CardsState,
  book: PriceBook,
  today: string,
): CardsState {
  const owned = state.cards.filter((c) => !c.wish);
  const known = owned.every(
    (c) => c.customUsd !== undefined || book[priceKey(c)],
  );
  if (!known || (owned.length === 0 && state.history.length === 0)) return state;
  const value = Math.round(summarize(owned, book).value * 100) / 100;
  if (state.history.some((h) => h.id === today && h.value === value)) return state;
  const history = [
    ...state.history.filter((h) => h.id !== today),
    { id: today, value },
  ].sort((a, b) => a.id.localeCompare(b.id));
  return { ...state, history };
}

export interface Mover {
  item: CardItem;
  from: number;
  to: number;
  since: string;
}

/** Biggest price changes over about a week, by dollars per card. */
export function getMovers(
  items: CardItem[],
  book: PriceBook,
  today: string,
  limit = 4,
): Mover[] {
  const weekAgo = shiftDateKey(today, -7);
  const seen = new Set<string>();
  const movers: Mover[] = [];
  for (const item of items) {
    const key = `${priceKey(item)}:${item.finish}`;
    if (item.wish || item.customUsd !== undefined || seen.has(key)) continue;
    seen.add(key);
    const entry = book[priceKey(item)];
    const to = entry?.usd[item.finish];
    if (to === undefined) continue;
    const past = entry.log.filter(
      ([date, usd]) => date < today && usd[item.finish] !== undefined,
    );
    const start = past.filter(([date]) => date <= weekAgo).pop() ?? past[0];
    if (!start) continue;
    const from = start[1][item.finish];
    if (Math.abs(to - from) >= 0.05) movers.push({ item, from, to, since: start[0] });
  }
  return movers
    .sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from))
    .slice(0, limit);
}

export type CardSort = "value" | "newest" | "name" | "set";

export function sortCards(items: CardItem[], book: PriceBook, sort: CardSort): CardItem[] {
  const byName = (a: CardItem, b: CardItem) => a.name.localeCompare(b.name);
  const compare: Record<CardSort, (a: CardItem, b: CardItem) => number> = {
    value: (a, b) =>
      (unitPrice(b, book) ?? -1) - (unitPrice(a, book) ?? -1) || byName(a, b),
    newest: (a, b) => b.addedAt - a.addedAt,
    name: byName,
    set: (a, b) =>
      a.setName.localeCompare(b.setName) ||
      a.number.localeCompare(b.number, undefined, { numeric: true }),
  };
  return [...items].sort(compare[sort]);
}

type CardDetails = Omit<CardItem, "id" | "addedAt">;

/** The same card in the same state. Its quantity may differ. */
export function hasSameDetails(a: CardDetails, b: CardDetails): boolean {
  return (
    priceKey(a) === priceKey(b) &&
    a.finish === b.finish &&
    a.condition === b.condition &&
    Boolean(a.wish) === Boolean(b.wish) &&
    a.paidUsd === b.paidUsd &&
    a.customUsd === b.customUsd &&
    a.targetUsd === b.targetUsd &&
    (a.notes ?? "") === (b.notes ?? "")
  );
}

/** Adding the same card again raises its count, except for graded slabs. */
export function isSameCopy(a: CardDetails, b: CardDetails): boolean {
  return a.condition !== "Graded" && hasSameDetails(a, b);
}

// ======================= CSV =======================

const COLUMNS: [header: string, value: (c: CardItem) => string | number | undefined][] = [
  ["Game", (c) => c.game],
  ["Name", (c) => c.name],
  ["Set", (c) => c.setName],
  ["Number", (c) => c.number],
  ["Rarity", (c) => c.rarity],
  ["Finish", (c) => c.finish],
  ["Condition", (c) => c.condition],
  ["Quantity", (c) => c.qty],
  ["Paid (USD each)", (c) => c.paidUsd],
  ["Own value (USD each)", (c) => c.customUsd],
  ["Wishlist", (c) => (c.wish ? "yes" : "")],
  ["Target (USD)", (c) => c.targetUsd],
  ["Notes", (c) => c.notes],
  ["Card ID", (c) => c.cardId],
  ["Image", (c) => c.image],
  ["Large image", (c) => c.imageLarge],
];

export function cardsToCsv(items: CardItem[], book: PriceBook): string {
  const cell = (value: string | number | undefined) => {
    const text = String(value ?? "");
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const rows = items.map((item) => [
    ...COLUMNS.map(([, value]) => cell(value(item))),
    cell(unitPrice(item, book) ?? undefined),
  ]);
  return [[...COLUMNS.map(([h]) => h), "Market price (USD)"], ...rows]
    .map((row) => row.join(","))
    .join("\r\n");
}

export function isOwnCsv(text: string): boolean {
  return /^\uFEFF?Game,Name,.*Card ID,Image/.test(text);
}

/** Reads a file made by `cardsToCsv`. */
export function cardsFromCsv(text: string): CardDetails[] {
  const [headers = [], ...rows] = parseCsv(text);
  const column = (name: string) =>
    headers.findIndex((h) => h.trim().toLowerCase() === name.toLowerCase());
  if (["Game", "Name", "Card ID"].some((name) => column(name) === -1)) {
    throw new Error("This file wasn’t exported from Cards.");
  }
  const https = (url: string) => (url.startsWith("https://") ? url : undefined);
  return rows.flatMap((row) => {
    const get = (name: string) => row[column(name)]?.trim() ?? "";
    const money = (name: string) => {
      const amount = get(name) ? parseAmount(get(name)) : null;
      return amount !== null && amount >= 0 ? amount : undefined;
    };
    const game = CARD_GAMES.find((g) => g.id === get("Game").toLowerCase());
    if (!game || !get("Card ID") || !get("Name")) return [];
    return {
      game: game.id,
      cardId: get("Card ID"),
      name: get("Name"),
      setName: get("Set"),
      number: get("Number"),
      rarity: get("Rarity"),
      finish: get("Finish") || "normal",
      condition: CARD_CONDITIONS.find((c) => c === get("Condition")) ?? "NM",
      qty: Math.max(1, Number.parseInt(get("Quantity"), 10) || 1),
      paidUsd: money("Paid (USD each)"),
      customUsd: money("Own value (USD each)"),
      wish: get("Wishlist") === "yes" || undefined,
      targetUsd: money("Target (USD)"),
      notes: get("Notes") || undefined,
      image: https(get("Image")),
      imageLarge: https(get("Large image")),
    };
  });
}
