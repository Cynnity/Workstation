import { makeId } from "@/lib/id";
import { pictureFiles, shrinkPicture } from "@/lib/pictures";
import { removeById } from "@/lib/removeById";
import type { BookLanguage, MangaSeries, MangaVolume, MerchItem, Price, ShelfState } from "@/types/shelf";
import type { ShoppingItem } from "@/types/shopping";
import type { TripExpense } from "@/types/trip";

export const LANGUAGES: { id: BookLanguage; label: string }[] = [
  { id: "en", label: "English" },
  { id: "ja", label: "Japanese" },
];
export const languageName = (id: BookLanguage) => LANGUAGES.find((l) => l.id === id)!.label;

export const shelfPhotos = pictureFiles("shelf-photo");
export const readShelfPhoto = (file: Blob) =>
  shrinkPicture(file, { idPrefix: "pic", maxSide: 1000, quality: 0.8, problem: "That picture can't be opened. Try another one." });

export const emptyShelf = (): ShelfState => ({ version: 1, updatedAt: 0, series: [], volumes: [], merch: [] });

const HIGHEST = 999;
const MOST_AT_ONCE = 300;

/** "1-5, 7" as numbers, or null when it isn't a list of volumes. */
export function parseVolumes(text: string): number[] | null {
  const parts = text
    .normalize("NFKC")
    .replace(/\s*[-–—~〜]\s*/g, "-")
    .split(/[\s,、;]+/)
    .filter(Boolean);
  const numbers = new Set<number>();
  for (const part of parts) {
    const range = /^(\d{1,3}(?:\.\d)?)(?:-(\d{1,3}))?$/.exec(part);
    if (!range) return null;
    const from = Number(range[1]);
    const to = range[2] === undefined ? from : Number(range[2]);
    if (to < from || to > HIGHEST || to - from > MOST_AT_ONCE) return null;
    for (let n = from; n <= to; n++) numbers.add(n);
  }
  return numbers.size > 0 ? [...numbers].sort((a, b) => a - b) : null;
}

/** "1–3, 5, 7–8" */
export function formatRanges(numbers: number[]): string {
  const runs: [number, number][] = [];
  for (const n of numbers) {
    const last = runs[runs.length - 1];
    if (last && n === last[1] + 1) last[1] = n;
    else runs.push([n, n]);
  }
  return runs.map(([from, to]) => (from === to ? String(from) : `${from}–${to}`)).join(", ");
}

/** What you have of a series in one language. */
export function progressOf(volumes: Pick<MangaVolume, "number">[], total?: number) {
  const owned = [...new Set(volumes.map((v) => v.number))].sort((a, b) => a - b);
  const highest = Math.floor(owned[owned.length - 1] ?? 0);
  const gaps: number[] = [];
  for (let n = 1; n < highest; n++) if (!owned.includes(n)) gaps.push(n);
  return { owned, gaps, toGo: total === undefined ? undefined : Math.max(0, total - highest) };
}

export const volumesOf = (volumes: MangaVolume[], seriesId: string, language: BookLanguage) =>
  volumes.filter((v) => v.seriesId === seriesId && v.language === language);

export function splitOwned(numbers: number[], seriesId: string, language: BookLanguage, volumes: MangaVolume[]) {
  const owned = new Set(volumesOf(volumes, seriesId, language).map((v) => v.number));
  return { fresh: numbers.filter((n) => !owned.has(n)), doubles: numbers.filter((n) => owned.has(n)) };
}

export interface NewVolumes extends Pick<MangaVolume, "seriesId" | "language" | "isbn" | "paid" | "boughtOn" | "notes" | "shoppingId"> {
  numbers: number[];
}

/** Adds them all, also ones that are there already: those become second copies. */
export function addVolumes(state: ShelfState, { numbers, ...details }: NewVolumes): ShelfState {
  const taken = new Set(state.volumes.map((v) => v.id));
  const added = numbers.map((number): MangaVolume => {
    // The same on every device, so adding it on two of them doesn't make a second copy
    const id = `vol-${details.seriesId}-${details.language}-${number}`;
    return { ...details, id: taken.has(id) ? makeId("vol") : id, number, addedAt: Date.now() };
  });
  return { ...state, volumes: [...state.volumes, ...added] };
}

/** Only what sounds: case, spaces, dashes and the kind of brackets differ everywhere. */
const nameKey = (name: string) =>
  name.normalize("NFKC").toLowerCase().replace(/×/g, "x").replace(/[^\p{L}\p{N}]/gu, "");

export function findSeries(names: (string | undefined)[], series: MangaSeries[]): MangaSeries | undefined {
  const keys = new Set(names.map((n) => nameKey(n ?? "")).filter(Boolean));
  return series.find((s) => [s.title, s.titleJa, ...(s.aliases ?? [])].some((n) => n && keys.has(nameKey(n))));
}

export interface NewBooks extends Omit<NewVolumes, "seriesId"> {
  /** One of yours by its id, or what a new one is called */
  series: Pick<MangaSeries, "title" | "titleJa" | "total" | "image"> & { id?: string; aniListId?: string };
  /** What the book lookup called it, so the next scan finds the series by itself */
  lookupTitle?: string;
}

export const aniListSeriesId = (aniListId: string) => `series-al-${aniListId}`;

/** Adds the books to the series they belong to, and the series too when it's new. */
export function addBooks(state: ShelfState, { series, lookupTitle, ...books }: NewBooks): { state: ShelfState; seriesId: string } {
  const { id, aniListId, ...details } = series;
  const newId = aniListId ? aniListSeriesId(aniListId) : makeId("series");
  const old = state.series.find((s) => s.id === (id ?? newId)) ?? findSeries([series.title, series.titleJa], state.series);
  const into: MangaSeries = old ?? { ...details, title: series.title.trim(), id: newId, addedAt: Date.now() };
  const learned =
    lookupTitle && !findSeries([lookupTitle], [into]) ? { ...into, aliases: [...(into.aliases ?? []), lookupTitle] } : into;
  const list = old ? state.series.map((s) => (s === old ? learned : s)) : [...state.series, learned];
  return { state: addVolumes({ ...state, series: list }, { ...books, seriesId: into.id }), seriesId: into.id };
}

/** Series with these words in any of their names. */
export function filterSeries(series: MangaSeries[], query: string): MangaSeries[] {
  const key = nameKey(query);
  return series.filter((s) => [s.title, s.titleJa, ...(s.aliases ?? [])].some((n) => n && nameKey(n).includes(key)));
}

export const formatPrice = ([amount, currency]: Price) =>
  currency === "JPY"
    ? `¥${Math.round(amount).toLocaleString("en-US")}`
    : `$${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** "¥1,248 and $12.00". Yen and dollars stay apart, because the rate was another one every time. */
export function formatPaid(paid: (Price | undefined)[]): string {
  return (["JPY", "USD"] as const)
    .map((currency): Price => [paid.reduce((sum, p) => sum + (p?.[1] === currency ? p[0] : 0), 0), currency])
    .filter(([amount]) => amount > 0)
    .map(formatPrice)
    .join(" and ");
}

export function deleteSeries(state: ShelfState, id: string) {
  const { removed, rest, restore } = removeById(state.series, id);
  const gone = state.volumes.filter((v) => v.seriesId === id);
  return {
    removed,
    state: { ...state, series: rest, volumes: state.volumes.filter((v) => v.seriesId !== id) },
    restore: (now: ShelfState): ShelfState => ({
      ...now,
      series: restore(now.series),
      volumes: [...now.volumes, ...gone.filter((g) => !now.volumes.some((v) => v.id === g.id))],
    }),
  };
}

/** The same on every device, so sending it from two of them makes one */
export const merchIdOf = (item: Pick<ShoppingItem, "id">) => `merch-${item.id}`;

export const isOnShelf = (shelf: Pick<ShelfState, "merch" | "volumes">, item: Pick<ShoppingItem, "id">) =>
  shelf.merch.some((m) => m.id === merchIdOf(item)) || shelf.volumes.some((v) => v.shoppingId === item.id);

export const paidFor = (expense: Pick<TripExpense, "amountJpy" | "amountUsd">): Price =>
  expense.amountUsd === undefined ? [expense.amountJpy, "JPY"] : [expense.amountUsd, "USD"];

export function merchFromShopping(
  item: ShoppingItem,
  expense: Pick<TripExpense, "date" | "amountJpy" | "amountUsd">,
): MerchItem {
  return {
    id: merchIdOf(item),
    name: item.name,
    quantity: item.quantity,
    paid: paidFor(expense),
    ...(item.store && { store: item.store }),
    ...(expense.date && { boughtOn: expense.date }),
    ...(item.notes && { notes: item.notes }),
    ...(item.photo && { photo: item.photo }),
    addedAt: Date.now(),
  };
}
