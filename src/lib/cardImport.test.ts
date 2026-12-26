import { describe, expect, it } from "vitest";
import { matchCondition, matchFinish, parseQuickEntry, readCardFile } from "./cardImport";
import { setNames } from "./cardSources";

describe("quick entry", () => {
  const read = (text: string, set = "") => {
    const r = parseQuickEntry(text, "pokemon", set);
    return r && [r.want.set, r.want.name, r.want.number, r.qty, r.finish];
  };
  it.each([
    ["25", "", [undefined, undefined, "25", 1, undefined]],
    ["4/102 x3", "", [undefined, undefined, "4/102", 3, undefined]],
    ["MEW 25 r 2x", "", ["MEW", undefined, "25", 2, "reverse"]],
    ["151 25", "", ["151", undefined, "25", 1, undefined]],
    ["TG05 f", "Lost Origin", ["Lost Origin", undefined, "TG05", 1, "foil"]],
    ["pikachu", "Jungle", ["Jungle", "pikachu", undefined, 1, undefined]],
  ])("%s in %s", (text, set, expected) => expect(read(text, set)).toEqual(expected));
  it("ignores an empty line", () => expect(read("  x3 ")).toBeNull());
});

it.each([
  ["foil", ["normal", "holofoil", "reverse-holofoil"], "holofoil"],
  ["Reverse Holofoil", ["normal", "holofoil", "reverse-holofoil"], "reverse-holofoil"],
  ["Near Mint Reverse Holofoil", ["holofoil", "reverse-holofoil"], "reverse-holofoil"],
  ["", ["normal", "foil"], "normal"],
  ["false", ["foil", "normal"], "normal"],
  ["Non-Foil", ["foil", "normal"], "normal"],
  ["1st Edition Holofoil", ["unlimited-holofoil", "1st-edition-holofoil"], "1st-edition-holofoil"],
  ["etched", ["normal", "foil", "etched"], "etched"],
  ["foil", ["normal"], "normal"],
])("finish %s", (hint, finishes, expected) => expect(matchFinish(hint, finishes)).toBe(expected));

it.each([
  ["Near Mint", "NM"], ["near_mint", "NM"], ["Lightly Played Foil", "LP"], ["excellent", "LP"],
  ["Moderately Played", "MP"], ["HP", "HP"], ["Damaged", "DMG"], ["", "NM"],
])("condition %s", (text, expected) => expect(matchCondition(text)).toBe(expected));

it("reads set names from other apps", () => {
  expect(setNames("SWSH07: Evolving Skies")).toContain("evolving skies");
  expect(setNames("SV: Scarlet & Violet 151")).toContain("151");
  expect(setNames("SV01: Scarlet & Violet Base Set")).not.toContain("base set");
  expect(setNames("Base Set")).toEqual(["base set"]);
});

describe("files from other apps", () => {
  it("reads a Magic list with Scryfall ids", () => {
    const { requests } = readCardFile(
      'Name,Set code,Set name,Collector number,Foil,Quantity,Scryfall ID,Purchase price,Purchase price currency,Condition\n"Sol Ring",cmr,Commander Legends,472,foil,2,abc,1.5,USD,near_mint\nBolt,msc,X,806,normal,1,def,3,EUR,good',
      "pokemon",
    );
    expect(requests).toMatchObject([
      { want: { game: "magic", set: "cmr", number: "472", cardId: "abc" }, qty: 2, finish: "foil", paidUsd: 1.5 },
      { condition: "MP", paidUsd: undefined },
    ]);
  });
  it("reads several games, grades and leaves out the rest", () => {
    const file = readCardFile(
      "Category,Set,Product Name,Card Number,Variance,Grade,Card Condition,Average Cost Paid (USD),Quantity\nPokemon,Base Set,Charizard,4/102,Holofoil,PSA 9.0,,$900.00,1\nPokemon,151,Pikachu,025/165,Normal,Ungraded,Near Mint,,0\nYuGiOh,LOB,Blue-Eyes,1,,,,,1\nRiftbound,Origins,Jinx,30,Foil,Ungraded,Lightly Played,2,3",
      "pokemon",
    );
    expect(file.skipped).toBe(2);
    expect(file.requests).toMatchObject([
      { condition: "Graded", notes: "PSA 9.0", paidUsd: 900 },
      { want: { game: "riftbound" }, condition: "LP", qty: 3 },
    ]);
  });
  it("rejects a file without cards", () => {
    expect(() => readCardFile("Date,Amount\n1,2", "magic")).toThrow();
  });
});
