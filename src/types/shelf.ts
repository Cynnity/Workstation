export type BookLanguage = "en" | "ja";

/** One value, so a sync never puts one device's amount with another's currency */
export type Price = [amount: number, currency: "USD" | "JPY"];

export interface MangaSeries {
  id: string;
  title: string;
  /** How it's written in Japanese */
  titleJa?: string;
  /** What it's called in book lookups, learned when a scan was put with this series by hand */
  aliases?: string[];
  /** How many volumes there are in all, when that's known */
  total?: number;
  /** A cover from AniList */
  image?: string;
  /** Your own cover, saved as its own file (see lib/shelf) */
  photo?: string;
  addedAt: number;
}

/** One book you own. Two copies are two of these. */
export interface MangaVolume {
  id: string;
  seriesId: string;
  language: BookLanguage;
  number: number;
  isbn?: string;
  paid?: Price;
  /** YYYY-MM-DD */
  boughtOn?: string;
  notes?: string;
  /** The item on the shopping list it came from */
  shoppingId?: string;
  addedAt: number;
}

export interface MerchItem {
  id: string;
  name: string;
  maker?: string;
  /** The series or artist it's from */
  from?: string;
  quantity: number;
  /** For all of them together */
  paid?: Price;
  store?: string;
  /** YYYY-MM-DD */
  boughtOn?: string;
  notes?: string;
  photo?: string;
  addedAt: number;
}

/** `data/shelf.json` */
export interface ShelfState {
  version: 1;
  updatedAt: number;
  series: MangaSeries[];
  volumes: MangaVolume[];
  merch: MerchItem[];
}
