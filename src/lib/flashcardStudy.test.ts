import { describe, expect, it } from "vitest";
import { answerStep, choicesFor, gradeTest, learnRound, makeTest, matchTiles, shuffled } from "./flashcardStudy";
import type { Flashcard } from "../types/flashcards";

/** Repeatable "random" numbers */
const seeded = (seed = 7) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const deck = (n: number): Flashcard[] =>
  Array.from({ length: n }, (_, i) => ({ id: `c${i}`, term: `term ${i}`, definition: `meaning ${i}` }));

it("shuffles without losing or changing anything", () => {
  const list = [1, 2, 3, 4, 5, 6, 7, 8];
  const mixed = shuffled(list, seeded());
  expect([...mixed].sort()).toEqual(list);
  expect(mixed).not.toEqual(list);
  expect(list[0]).toBe(1);
});

describe("multiple choice", () => {
  it("has the right answer once, and three others", () => {
    for (let seed = 1; seed < 30; seed++) {
      const choices = choicesFor(deck(8)[2], deck(8), "term", seeded(seed));
      expect(choices).toHaveLength(4);
      expect(new Set(choices).size).toBe(4);
      expect(choices).toContain("term 2");
    }
  });

  it("never offers a second right answer", () => {
    const cards: Flashcard[] = [
      { id: "1", term: "bank", definition: "river side" },
      { id: "2", term: "Bank", definition: "money" },
      { id: "3", term: "shore", definition: "River side." },
      { id: "4", term: "hill", definition: "high land" },
    ];
    // Asked for "bank", so the other meaning would be right too
    expect(choicesFor(cards[0], cards, "definition", seeded())!.sort()).toEqual(["high land", "river side"]);
    expect(choicesFor(cards[0], cards, "term", seeded())!.sort()).toEqual(["bank", "hill"]);
  });

  it("isn't possible without another answer", () => {
    expect(choicesFor(deck(1)[0], deck(1), "term")).toBeNull();
  });
});

describe("Learn", () => {
  it("takes unfinished cards, a few at a time", () => {
    const round = learnRound(deck(12), { c0: 2, c1: 1 }, seeded());
    expect(round).toHaveLength(7);
    expect(round.map((c) => c.id)).not.toContain("c0");
    expect(round.map((c) => c.id)).toContain("c1");
    expect(learnRound(deck(2), { c0: 2, c1: 2 })).toEqual([]);
  });

  it("goes from choosing to typing to done, and brings a missed card back later", () => {
    const queue = ["a", "b", "c", "d", "e"];
    expect(answerStep(queue, 0, true)).toEqual({ stage: 1, queue: ["b", "c", "d", "e", "a"] });
    expect(answerStep(queue, 1, true)).toEqual({ stage: 2, queue: ["b", "c", "d", "e"] });
    expect(answerStep(queue, 1, false)).toEqual({ stage: 0, queue: ["b", "c", "d", "a", "e"] });
    expect(answerStep(["a"], 0, false)).toEqual({ stage: 0, queue: ["a"] });
  });
});

describe("Test", () => {
  const all = { count: 10, kinds: ["choice", "truth", "written"] as const, answer: "term" as const };

  it("asks every card once and mixes the kinds of questions", () => {
    const test = makeTest(deck(12), { ...all, kinds: [...all.kinds] }, seeded());
    expect(test).toHaveLength(10);
    expect(new Set(test.map((q) => q.card.id)).size).toBe(10);
    expect(new Set(test.map((q) => q.kind))).toEqual(new Set(all.kinds));
  });

  it("asks for what was chosen, and no more than there is", () => {
    const test = makeTest(deck(3), { count: 10, kinds: ["written"], answer: "definition" }, seeded());
    expect(test).toHaveLength(3);
    expect(test[0]).toMatchObject({ kind: "written", prompt: test[0].card.term, answer: test[0].card.definition });
  });

  it("has true and false statements that are right about it", () => {
    const test = makeTest(deck(40), { count: 40, kinds: ["truth"], answer: "term" }, seeded());
    const truths = test.flatMap((q) => (q.kind === "truth" ? [q] : []));
    expect(truths).toHaveLength(40);
    for (const q of truths) expect(q.isTrue).toBe(q.shown === q.answer);
    const yes = truths.filter((q) => q.isTrue).length;
    expect(yes).toBeGreaterThan(8);
    expect(yes).toBeLessThan(32);
  });

  it("writes the question out when there is nothing to choose from", () => {
    expect(makeTest(deck(1), { count: 5, kinds: ["choice"], answer: "term" })[0].kind).toBe("written");
  });

  it("grades, and lets me mark an answer right myself", () => {
    const test = makeTest(deck(4), { count: 4, kinds: ["written"], answer: "term" }, seeded());
    const answers = { [test[0].id]: test[0].answer.toUpperCase(), [test[1].id]: "close enough" };
    const graded = gradeTest(test, answers, []);
    expect(graded).toMatchObject({ right: 1, total: 4, percent: 25 });
    expect(graded.missed.map((q) => q.id)).toEqual([test[1].id, test[2].id, test[3].id]);
    expect(gradeTest(test, answers, [test[1].id])).toMatchObject({ right: 2, percent: 50 });
  });

  it("grades true and false", () => {
    const [q] = makeTest(deck(5), { count: 1, kinds: ["truth"], answer: "term" }, seeded());
    if (q.kind !== "truth") throw new Error("wrong kind");
    expect(gradeTest([q], { [q.id]: q.isTrue ? "true" : "false" }, []).right).toBe(1);
    expect(gradeTest([q], { [q.id]: q.isTrue ? "false" : "true" }, []).right).toBe(0);
  });
});

describe("Match", () => {
  it("lays out both sides of up to six cards", () => {
    const tiles = matchTiles(deck(20), seeded());
    expect(tiles).toHaveLength(12);
    expect(new Set(tiles.map((t) => t.key)).size).toBe(12);
    expect(new Set(tiles.map((t) => t.pair)).size).toBe(6);
    expect(matchTiles(deck(3))).toHaveLength(6);
  });

  it("prefers cards short enough to read on a tile", () => {
    const cards = [...deck(8), ...deck(8).map((c) => ({ ...c, id: `l${c.id}`, term: `long ${c.id}`, definition: "x".repeat(200) + c.id }))];
    expect(matchTiles(cards, seeded()).every((t) => t.text.length < 90)).toBe(true);
  });

  it("never lays out two tiles that look the same", () => {
    const cards = [...deck(2), { id: "x", term: "Term 0", definition: "other" }, { id: "y", term: "z", definition: "meaning 1" }];
    for (let seed = 1; seed < 20; seed++) {
      const texts = matchTiles(cards, seeded(seed)).map((t) => t.text.toLowerCase());
      expect(new Set(texts).size).toBe(texts.length);
    }
  });
});
