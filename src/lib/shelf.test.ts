import { describe, expect, it } from "vitest";
import type { MangaVolume, ShelfState } from "@/types/shelf";
import { mergeJson } from "./sync/merge";
import {
  addBooks,
  addVolumes,
  deleteSeries,
  emptyShelf,
  findSeries,
  formatPaid,
  formatRanges,
  isOnShelf,
  merchFromShopping,
  parseVolumes,
  progressOf,
  splitOwned,
} from "./shelf";

const series = (id: string, title: string, rest = {}) => ({ id, title, addedAt: 0, ...rest });
const shelf = (rest: Partial<ShelfState> = {}): ShelfState => ({ ...emptyShelf(), series: [series("s", "Made-up Hero")], ...rest });
const own = (numbers: number[], language: "en" | "ja" = "en", state = shelf()) => addVolumes(state, { seriesId: "s", language, numbers });

describe("volume numbers", () => {
  it("reads lists and ranges however they're typed", () => {
    expect(parseVolumes("1-3, 7")).toEqual([1, 2, 3, 7]);
    expect(parseVolumes(" 4 – 5 1、10.5  7~8")).toEqual([1, 4, 5, 7, 8, 10.5]);
    expect(parseVolumes("3, 3")).toEqual([3]);
    expect(parseVolumes("0")).toEqual([0]);
  });
  it("refuses what isn't a list of volumes", () => {
    for (const text of ["", "one", "1-", "1-9999", "-3", "5-4", "2027"]) expect(parseVolumes(text)).toBeNull();
  });
  it("writes them short", () => {
    expect(formatRanges([1, 2, 3, 5, 7, 8, 10.5])).toBe("1–3, 5, 7–8, 10.5");
    expect(formatRanges([])).toBe("");
  });
});

it("knows the gaps and what is left to the end", () => {
  const { volumes } = own([1, 2, 3, 4, 5, 7]);
  expect(progressOf(volumes, 24)).toEqual({ owned: [1, 2, 3, 4, 5, 7], gaps: [6], toGo: 17 });
  expect(progressOf(volumes)).toEqual({ owned: [1, 2, 3, 4, 5, 7], gaps: [6], toGo: undefined });
  // Half volumes and a volume 0 are extras, never gaps
  expect(progressOf(own([0, 1, 2.5, 3]).volumes, 3)).toEqual({ owned: [0, 1, 2.5, 3], gaps: [2], toGo: 0 });
});

describe("books you already have", () => {
  it("are found per language", () => {
    const { volumes } = own([3], "en");
    expect(splitOwned([2, 3], "s", "en", volumes)).toEqual({ fresh: [2], doubles: [3] });
    expect(splitOwned([3], "s", "ja", volumes)).toEqual({ fresh: [3], doubles: [] });
    expect(splitOwned([3], "other", "en", volumes)).toEqual({ fresh: [3], doubles: [] });
  });
  it("can still be added as a second copy", () => {
    const state = own([3], "en", own([3]));
    expect(state.volumes).toHaveLength(2);
    expect(new Set(state.volumes.map((v) => v.id)).size).toBe(2);
    expect(progressOf(state.volumes).owned).toEqual([3]);
  });
  it("become one when two devices add the same volume", () => {
    const base = shelf();
    const merged = mergeJson(base, own([1, 2]), own([2, 3])) as ShelfState;
    expect(merged.volumes.map((v) => v.number).sort()).toEqual([1, 2, 3]);
  });
});

it("finds a series by any of its names, however it's written", () => {
  const list = [
    series("f", "Frieren: Beyond Journey’s End", { titleJa: "葬送のフリーレン" }),
    series("x", "SPY x FAMILY", { aliases: ["Spy Family special"] }),
    series("k", "Kaguya", { titleJa: "かぐや様は告らせたい～天才たちの恋愛頭脳戦～" }),
  ];
  const id = (...titles: string[]) => findSeries(titles, list)?.id;
  expect(id("frieren beyond journey's end")).toBe("f");
  expect(id("nothing", "葬送のフリーレン")).toBe("f");
  expect(id("ＳＰＹ×ＦＡＭＩＬＹ")).toBe("x");
  expect(id("Spy Family Special")).toBe("x");
  expect(id("かぐや様は告らせたい : 天才たちの恋愛頭脳戦")).toBe("k");
  expect(id("Spy")).toBeUndefined();
  expect(id("", "!?")).toBeUndefined();
});

it("adds up what was paid, each currency apart", () => {
  const paid = [[500, "JPY"], [11.99, "USD"], [748, "JPY"], undefined, [0.01, "USD"]] as MangaVolume["paid"][];
  expect(formatPaid(paid)).toBe("¥1,248 and $12.00");
  expect(formatPaid([[9.5, "USD"]])).toBe("$9.50");
  expect(formatPaid([undefined])).toBe("");
});

it("deletes a series with its books, and puts all of it back", () => {
  const start = own([1, 2], "en", shelf({ series: [series("s", "Hero"), series("t", "Other")] }));
  const full = addVolumes(start, { seriesId: "t", language: "ja", numbers: [1] });
  const { state, restore } = deleteSeries(full, "s");
  expect(state.series.map((s) => s.id)).toEqual(["t"]);
  expect(state.volumes.map((v) => v.seriesId)).toEqual(["t"]);
  const back = restore(state);
  expect(back.series.map((s) => s.id).sort()).toEqual(["s", "t"]);
  expect(back.volumes).toHaveLength(3);
  expect(restore(back).volumes).toHaveLength(3);
});

it("takes a bought item over from the shopping list, always under the same id", () => {
  const item = { id: "buy-1", name: "Acrylic stand", store: "Nakano", quantity: 2, notes: "blue", photo: "pic-1", createdAt: 0 };
  const expense = { id: "e", date: "2030-01-05", title: "", category: "Shopping", amountJpy: 3000, createdAt: 0 } as const;
  const merch = merchFromShopping(item, expense);
  expect(merch).toMatchObject({
    id: "merch-buy-1", name: "Acrylic stand", store: "Nakano", quantity: 2, notes: "blue", photo: "pic-1", paid: [3000, "JPY"], boughtOn: "2030-01-05",
  });
  expect(merchFromShopping({ ...item, store: "", photo: undefined }, { ...expense, date: "" })).not.toHaveProperty("store");
});

describe("adding books to a series", () => {
  const books = { language: "ja" as const, numbers: [1] };
  const frieren = { aniListId: "118586", title: "Frieren", titleJa: "葬送のフリーレン", image: "https://x/y.jpg" };

  it("makes the series when it's new, with the same id on every device", () => {
    const { state, seriesId } = addBooks(emptyShelf(), { ...books, series: frieren });
    expect(seriesId).toBe("series-al-118586");
    expect(state.series).toMatchObject([{ title: "Frieren", titleJa: "葬送のフリーレン", image: "https://x/y.jpg" }]);
    expect(state.series[0]).not.toHaveProperty("aniListId");
    expect(state.volumes).toMatchObject([{ seriesId, number: 1, language: "ja" }]);
  });
  it("uses the one that's there, also under another name", () => {
    const start = shelf({ series: [series("s", "葬送のフリーレン")] });
    expect(addBooks(start, { ...books, series: frieren }).seriesId).toBe("s");
    expect(addBooks(start, { ...books, series: { title: "  葬送のフリーレン " } }).state.series).toHaveLength(1);
    expect(addBooks(start, { ...books, series: { id: "s", title: "anything" } }).seriesId).toBe("s");
  });
  it("remembers what the lookup calls it, once", () => {
    const first = addBooks(shelf(), { ...books, series: { id: "s", title: "" }, lookupTitle: "HERO MADE UP" }).state;
    expect(first.series[0].aliases).toEqual(["HERO MADE UP"]);
    const second = addBooks(first, { ...books, numbers: [2], series: { id: "s", title: "" }, lookupTitle: "Hero, made up" }).state;
    expect(second.series[0].aliases).toEqual(["HERO MADE UP"]);
    expect(addBooks(shelf(), { ...books, series: { id: "s", title: "" }, lookupTitle: "made-up HERO" }).state.series[0].aliases).toBeUndefined();
  });
});

it("knows what from the shopping list is on the shelf already", () => {
  const merch = { id: "merch-buy-1", name: "Stand", quantity: 1, addedAt: 0 };
  const state = { ...addVolumes(shelf(), { seriesId: "s", language: "en", numbers: [1], shoppingId: "buy-2" }), merch: [merch] };
  expect(["buy-1", "buy-2", "buy-3"].map((id) => isOnShelf(state, { id }))).toEqual([true, true, false]);
});
