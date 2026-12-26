import { describe, expect, it } from "vitest";
import {
  addQuotes, cardsFromCsv, cardsToCsv, getMovers, matchesQuery, nameWord, numberWords, recordValue, summarize,
} from "./cards";
import { toMagicQuote, toPokemonQuote, type ScryfallCard, type TcgdexCard } from "./cardSources";
import type { CardItem, CardQuote, CardsState } from "@/types/cards";

const item = (id: string, extra: Partial<CardItem> = {}): CardItem => ({
  id, game: "pokemon", cardId: id, name: id, setName: "Base Set", number: "4/102", rarity: "Rare",
  finish: "normal", condition: "NM", qty: 1, addedAt: 1, ...extra,
});
const quote = (id: string, usd: Record<string, number>): CardQuote => ({
  card: item(id), finishes: Object.keys(usd), usd,
});

describe("searching", () => {
  const charizard = { name: "Charizard", setName: "Base Set", number: "4/102" };
  it.each([
    ["charizard", true],
    ["charizard 4", true],
    ["Charizard 004/102", true],
    ["base charizard", true],
    ["charizard 4/100", false],
    ["charizard 5", false],
    ["charizard jungle", false],
  ])("%s → %s", (q, expected) => expect(matchesQuery(charizard, q)).toBe(expected));

  it("ignores accents and leading zeros", () => {
    expect(matchesQuery({ name: "Flabébé", setName: "X", number: "TG05" }, "flabebe tg5")).toBe(true);
  });
  it("finds a number that is part of the set's name", () => {
    expect(matchesQuery({ name: "Pikachu", setName: "Pokémon 151", number: "25" }, "pikachu 151")).toBe(true);
  });
  it("picks a word a name lookup understands", () => {
    expect(nameWord("4/102 charizard")).toBe("charizard");
    expect(nameWord("N 101")).toBe("N");
    expect(nameWord("151")).toBe("");
  });
  it("recognizes card numbers", () => {
    expect(numberWords("base #004/102 tg05/tg30 charizard")).toEqual(["004", "TG05"]);
  });
});

describe("value", () => {
  const book = addQuotes({}, [quote("a", { normal: 10, foil: 30 }), quote("b", {})], "2026-12-26");
  it("adds up priced cards and leaves out the wishlist", () => {
    const cards = [
      item("a", { qty: 2, paidUsd: 4 }), item("a", { finish: "foil" }), item("b"),
      item("b", { customUsd: 100, condition: "Graded" }), item("a", { wish: true }),
    ];
    expect(summarize(cards, book)).toEqual({ value: 150, count: 5, unpriced: 1, gain: 12, paid: 8 });
  });

  const state = (cards: CardItem[]): CardsState => ({ version: 1, updatedAt: 0, cards, history: [] });
  it("records one total a day, and none while a price is unknown", () => {
    const first = recordValue(state([item("a")]), book, "2026-12-26");
    expect(first.history).toEqual([{ id: "2026-12-26", value: 10 }]);
    expect(recordValue(first, book, "2026-12-26")).toBe(first);
    expect(recordValue(state([item("a"), item("new")]), book, "2026-12-26").history).toEqual([]);
  });

  it("compares with the price a week ago", () => {
    let prices = addQuotes({}, [quote("a", { normal: 5 })], "2026-12-10");
    prices = addQuotes(prices, [quote("a", { normal: 8 })], "2026-12-19");
    prices = addQuotes(prices, [quote("a", { normal: 9 })], "2026-12-25");
    prices = addQuotes(prices, [quote("a", { normal: 10 })], "2026-12-26");
    expect(getMovers([item("a"), item("a")], prices, "2026-12-26")).toMatchObject([
      { from: 8, to: 10, since: "2026-12-19" },
    ]);
  });
});

describe("price sources", () => {
  it("reads Pokémon prices per finish", () => {
    const card: TcgdexCard = {
      id: "swsh3-136", localId: "136", name: "Furret", set: { id: "swsh3", name: "Darkness Ablaze", cardCount: { official: 189 } },
      variants: { normal: true, reverse: true, holo: false, firstEdition: false },
      pricing: { tcgplayer: { unit: "USD", normal: { productId: 1, marketPrice: 0.24 }, "reverse-holofoil": { marketPrice: null, midPrice: 0.41 } } },
    };
    const result = toPokemonQuote(card, 0.9);
    expect(result.usd).toEqual({ normal: 0.24, "reverse-holofoil": 0.41 });
    expect(result.card).toMatchObject({ number: "136/189", image: expect.stringContaining("/1_200w") });
  });
  it("falls back to a converted European price", () => {
    const result = toPokemonQuote({
      id: "x-1", localId: "1", name: "X", set: { id: "x", name: "X" }, variants: { holo: true },
      pricing: { tcgplayer: null, cardmarket: { trend: 9 } },
    }, 0.9);
    expect(result).toMatchObject({ usd: { holofoil: 10 }, approx: true });
  });
  it("reads both sides of a Magic card and skips missing prices", () => {
    const result = toMagicQuote({
      id: "m", name: "A // B", set_name: "S", collector_number: "1", rarity: "rare", finishes: ["nonfoil", "foil"],
      prices: { usd: "1.50", usd_foil: null }, card_faces: [{ image_uris: { small: "s", normal: "n" } }],
    } as ScryfallCard);
    expect(result).toMatchObject({ finishes: ["normal", "foil"], usd: { normal: 1.5 }, card: { image: "s" } });
  });
});

it("exports and imports the same cards", () => {
  const cards = [
    item("a", { name: 'Mr. "Mime", Jr.', qty: 3, paidUsd: 1.5, notes: "line 1\nline 2" }),
    item("b", { wish: true, targetUsd: 20, image: "https://x/y.webp" }),
  ];
  const back = cardsFromCsv(cardsToCsv(cards, {}));
  expect(back).toEqual(cards.map(({ id: _, addedAt: __, ...rest }) => expect.objectContaining(rest)));
  expect(() => cardsFromCsv("a,b\n1,2")).toThrow();
});
