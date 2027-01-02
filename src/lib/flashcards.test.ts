import { describe, expect, it } from "vitest";
import {
  cardLanguage,
  exportCards,
  guessSeparator,
  importCards,
  mergeCards,
  sameAnswer,
} from "./flashcards";
import type { Flashcard } from "../types/flashcards";

const read = (text: string, separator = "\t", between = "\n") => importCards(text, { separator, between });
const pairs = (cards: { term: string; definition: string }[]) => cards.map((c) => [c.term, c.definition]);

describe("reading cards from text", () => {
  it("takes one card per line: term, tab, definition", () => {
    const { cards, problems } = read("cell\tsmallest unit of life\r\n\r\n  atom \t smallest part of an element  \n");
    expect(pairs(cards)).toEqual([
      ["cell", "smallest unit of life"],
      ["atom", "smallest part of an element"],
    ]);
    expect(problems).toEqual([]);
  });

  it("keeps everything after the first separator as the definition", () => {
    expect(pairs(read("ratio, 3, 4 or 5", ",").cards)).toEqual([["ratio", "3, 4 or 5"]]);
  });

  it("lists the lines it couldn't read, by their number in the file", () => {
    const { cards, problems } = read("a\t1\njust words\n\n\tno term\nno definition\t\nb\t2");
    expect(pairs(cards)).toEqual([["a", "1"], ["b", "2"]]);
    expect(problems).toEqual([
      { line: 2, text: "just words", reason: "separator" },
      { line: 4, text: "no term", reason: "term" },
      { line: 5, text: "no definition", reason: "definition" },
    ]);
  });

  it("reads cards that are separated by something else than a new line", () => {
    expect(pairs(read("a=1;b=2\nstill b; c=3", "=", ";").cards)).toEqual([["a", "1"], ["b", "2\nstill b"], ["c", "3"]]);
    expect(pairs(read("a\t1\nmore\n\nb\t2", "\t", "\n\n").cards)).toEqual([["a", "1\nmore"], ["b", "2"]]);
  });

  it("counts lines right when one card spans several", () => {
    expect(read('a\t"1\n2"\nbroken', "\t").problems).toEqual([{ line: 3, text: "broken", reason: "separator" }]);
    expect(read("a=1\n2;broken", "=", ";").problems[0].line).toBe(2);
  });

  it("leaves quotes alone unless a spreadsheet put them there", () => {
    expect(pairs(read('"Hello"\ta greeting\n"A" grade\tthe best\n"odd\tone\nlast"\tx').cards)).toEqual([
      ['"Hello"', "a greeting"],
      ['"A" grade', "the best"],
      ['"odd', "one"],
      ['last"', "x"],
    ]);
  });

  it("takes an exact copy of a card only once, but keeps two meanings", () => {
    const { cards, copies } = read("bank\triver side\nbank\tmoney\nBank\tmoney");
    expect(pairs(cards)).toEqual([["bank", "river side"], ["bank", "money"]]);
    expect(copies).toBe(1);
  });

  it("finds out what separates term and definition", () => {
    expect(guessSeparator("a\t1\nb\t2")).toBe("\t");
    expect(guessSeparator("cell - a unit, small\natom - a part\nion - charged")).toBe(" - ");
    expect(guessSeparator("uno,one\ndos,two")).toBe(",");
    expect(guessSeparator("just some text")).toBe("\t");
    expect(guessSeparator("")).toBe("\t");
  });
});

describe("writing cards as text", () => {
  it("can be read again without changing anything", () => {
    const cards = [
      ["cell", "a unit"],
      ["lines", "one\ntwo"],
      ['"Hello"', 'say "hi"'],
      ['"Hi" x', "\\nabla"],
      ["5' 11\"", "a height"],
    ].map(([term, definition], i) => ({ id: String(i), term, definition }));
    const text = exportCards(cards);
    const { cards: back, problems } = read(text);
    expect(pairs(back)).toEqual(pairs(cards));
    expect(problems).toEqual([]);
    expect(text.startsWith("cell\ta unit\n")).toBe(true);
  });
});

describe("importing into a set", () => {
  const old: Flashcard[] = [
    { id: "x1", term: "Cell", definition: "old", picture: "pic-1" },
    { id: "x2", term: "atom", definition: "a part" },
  ];

  it("updates matching terms, keeps their ids and pictures, and adds the rest", () => {
    const result = mergeCards("set-1", old, [
      { term: "ion", definition: "charged" },
      { term: " cell", definition: "new" },
      { term: "atom", definition: "a part" },
    ]);
    expect(result.cards.slice(0, 2)).toEqual([
      { id: "x1", term: "cell", definition: "new", picture: "pic-1" },
      old[1],
    ]);
    expect(pairs(result.cards)[2]).toEqual(["ion", "charged"]);
    expect(result).toMatchObject({ added: 1, changed: 1, same: 1 });
  });

  it("gives the same card the same id on every device", () => {
    const ids = () => mergeCards("set-1", [], [{ term: "ion", definition: "a" }, { term: "ion", definition: "b" }]).cards.map((c) => c.id);
    expect(ids()).toEqual(ids());
    expect(new Set(ids()).size).toBe(2);
    expect(mergeCards("set-2", [], [{ term: "ion", definition: "a" }]).cards[0].id).not.toBe(ids()[0]);
  });

  it("never gives two cards the same id, also after a term was changed", () => {
    const [ion] = mergeCards("set-1", [], [{ term: "ion", definition: "a" }]).cards;
    const result = mergeCards("set-1", [{ ...ion, term: "anion" }], [{ term: "ion", definition: "a" }]);
    expect(new Set(result.cards.map((c) => c.id)).size).toBe(2);
  });

  it("matches two meanings of a term with the right cards, in any order", () => {
    const two = [
      { id: "1", term: "bank", definition: "river side" },
      { id: "2", term: "bank", definition: "money" },
    ];
    const swapped = mergeCards("s", two, [{ term: "bank", definition: "money" }, { term: "bank", definition: "river side" }]);
    expect(swapped).toMatchObject({ cards: two, added: 0, changed: 0, same: 2 });
    const edited = mergeCards("s", two, [{ term: "bank", definition: "money" }, { term: "bank", definition: "edge" }]);
    expect(edited.cards.map((c) => c.definition)).toEqual(["edge", "money"]);
  });
});

describe("checking a typed answer", () => {
  it("ignores capitals, spacing and punctuation", () => {
    expect(sameAnswer("  the MITOCHONDRIA ", "The mitochondria.")).toBe(true);
    expect(sameAnswer("its", "it’s")).toBe(true);
    expect(sameAnswer("icecream", "ice-cream")).toBe(true);
    expect(sameAnswer("ＡＢＣ", "abc")).toBe(true);
  });

  it("still sees what makes an answer different", () => {
    expect(sameAnswer("atom", "atoms")).toBe(false);
    expect(sameAnswer("", "atom")).toBe(false);
    expect(sameAnswer("か", "が")).toBe(false);
    expect(sameAnswer("5", "-5")).toBe(false);
    expect(sameAnswer("3-5", "3 5")).toBe(true);
    expect(sameAnswer("C", "C++")).toBe(false);
    expect(sameAnswer("35", "3.5")).toBe(false);
    expect(sameAnswer("12", "1/2")).toBe(false);
    expect(sameAnswer("1000", "1,000")).toBe(true);
  });

  it("compares the signs themselves when there is nothing else", () => {
    expect(sameAnswer("!", "!")).toBe(true);
    expect(sameAnswer("?", "!")).toBe(false);
    expect(sameAnswer("", "!")).toBe(false);
  });
});

it("picks a voice by the letters of a card", () => {
  expect(cardLanguage("ありがとう")).toBe("ja-JP");
  expect(cardLanguage("東京")).toBe("ja-JP");
  expect(cardLanguage("감사")).toBe("ko-KR");
  expect(cardLanguage("спасибо")).toBe("ru-RU");
  expect(cardLanguage("thanks")).toBeUndefined();
});
