export type GameStatus = "playing" | "want" | "finished" | "dropped";

/** A game in the user's library. */
export interface Game {
  /** From the CheapShark id where there is one, so two devices add it once */
  id: string;
  title: string;
  status: GameStatus;
  addedAt: number;
  steamId?: string;
  /** CheapShark id, used for prices */
  priceId?: string;
  image?: string;
  /** 1 to 5 */
  rating?: number;
  hours?: number;
  platform?: string;
  notes?: string;
  /** YYYY-MM-DD */
  finishedOn?: string;
}

/** The connected Deadlock player. */
export interface DeadlockPlayer {
  id: number;
  name: string;
  avatar: string;
}

/** `data/games.json` */
export interface GamesState {
  version: 1;
  updatedAt: number;
  games: Game[];
  deadlock?: DeadlockPlayer | null;
}

export interface Match {
  id: number;
  hero: number;
  /** Milliseconds */
  start: number;
  seconds: number;
  kills: number;
  deaths: number;
  assists: number;
  souls: number;
  /** Null when the match wasn't scored */
  won: boolean | null;
  ranked: boolean;
  /** Rank after the match: the tier, then one digit for the step; 0 if none */
  badge: number;
  /** Rank progress won or lost */
  delta: number;
}

export interface DeadlockAssets {
  heroes: Record<string, { name: string; icon: string }>;
  ranks: Record<string, string>;
  fetchedAt: number;
}

export interface DeadlockData {
  playerId: number;
  matches: Match[];
  badge: number;
  fetchedAt: number;
}

export interface GamePrice {
  price: number;
  normal: number;
  /** The lowest it has ever been */
  lowest: number;
  url: string;
}
export interface PriceBook {
  fetchedAt: number;
  /** Everything that was looked up, also without a result */
  asked: string[];
  prices: Record<string, GamePrice>;
}
