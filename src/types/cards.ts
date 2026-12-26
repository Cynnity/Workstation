export type CardGame = "pokemon" | "riftbound" | "magic";

/** One printing of a card, as its price source knows it. */
export interface CardRef {
  game: CardGame;
  cardId: string;
  name: string;
  setName: string;
  number: string;
  rarity: string;
  image?: string;
  imageLarge?: string;
}

export const CARD_CONDITIONS = ["NM", "LP", "MP", "HP", "DMG", "Graded"] as const;
export type CardCondition = (typeof CARD_CONDITIONS)[number];

export interface CardItem extends CardRef {
  id: string;
  finish: string;
  condition: CardCondition;
  qty: number;
  /** Per card, in USD */
  paidUsd?: number;
  /** Replaces the market price, for graded or signed cards */
  customUsd?: number;
  notes?: string;
  addedAt: number;
  /** On the wishlist, not in the collection */
  wish?: boolean;
  targetUsd?: number;
}

export interface CardsState {
  version: 1;
  updatedAt: number;
  cards: CardItem[];
  /** Total value per day; the id is the date */
  history: { id: string; value: number }[];
}

/** What a price source says about a card right now. */
export interface CardQuote {
  card: CardRef;
  finishes: string[];
  usd: Record<string, number>;
  /** Converted from a European price because no US one exists */
  approx?: boolean;
}

export interface PriceEntry {
  at: number;
  usd: Record<string, number>;
  approx?: boolean;
  /** Earlier prices by date, oldest first */
  log: [date: string, usd: Record<string, number>][];
}

/** Prices stay on the device: every device can fetch its own. */
export type PriceBook = Record<string, PriceEntry>;
