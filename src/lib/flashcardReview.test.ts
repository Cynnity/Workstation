import { describe, expect, it } from "vitest";
import { comesBack, examDate, examPlan, examState, nextSchedule, reviewList, reviewSummary } from "./flashcardReview";
import { shiftDateKey } from "./when";
import type { CardProgress, FlashcardProgressState, FlashcardSet } from "../types/flashcards";
import type { WorkspaceItem } from "../types/records";

const TODAY = "2027-02-10";
const day = (n: number) => shiftDateKey(TODAY, n);

const makeSet = (count: number, more: Partial<FlashcardSet> = {}): FlashcardSet => ({
  id: "s",
  title: "Set",
  createdAt: 0,
  cards: Array.from({ length: count }, (_, i) => ({ id: `${more.id ?? "s"}${i}`, term: `t${i}`, definition: `d${i}` })),
  ...more,
});
const progress = (cards: Partial<CardProgress>[] = [], more: Partial<FlashcardProgressState> = {}): FlashcardProgressState => ({
  version: 1,
  updatedAt: 0,
  cards: cards.map((c) => ({ id: "", updatedAt: 0, ...c })),
  sets: [],
  ...more,
});

describe("when a card comes back", () => {
  it("waits longer after every right answer", () => {
    const first = nextSchedule(undefined, "good", TODAY);
    expect(first).toEqual([day(1), 1, 2.5, 0]);
    const second = nextSchedule(first, "good", day(1));
    expect(second).toEqual([day(4), 3, 2.5, 0]);
    expect(nextSchedule(second, "good", day(4))[1]).toBe(8);
  });

  it("starts over after a wrong one, and grows more slowly from then on", () => {
    const again = nextSchedule([TODAY, 20, 2.5, 0], "again", TODAY);
    expect(again).toEqual([TODAY, 0, 2.3, 1]);
    expect(nextSchedule(again, "good", TODAY)).toEqual([day(1), 1, 2.3, 1]);
  });

  it("orders hard, good and easy from soon to late", () => {
    for (const old of [undefined, [TODAY, 1, 2.5, 0], [TODAY, 3, 1.3, 2], [TODAY, 30, 2.5, 0]] as const) {
      const days = (["hard", "good", "easy"] as const).map((g) => nextSchedule(old && [...old], g, TODAY)[1]);
      expect(days[0]).toBeLessThanOrEqual(days[1]);
      expect(days[1]).toBeLessThan(days[2]);
      expect(days[0]).toBeGreaterThan(0);
    }
  });

  it("doesn't reward going over a card again on the same day", () => {
    const old = [day(10), 10, 2.5, 0] as const;
    expect(nextSchedule([...old], "good", TODAY)[1]).toBe(10);
  });

  it("counts part of the extra wait when a card was late", () => {
    expect(nextSchedule([day(-10), 10, 2.5, 0], "good", TODAY)[1]).toBe(38);
  });

  it("never waits longer than a year, or makes a card harder without end", () => {
    expect(nextSchedule([TODAY, 300, 2.5, 0], "easy", TODAY)[1]).toBe(365);
    let s = nextSchedule(undefined, "again", TODAY);
    for (let i = 0; i < 20; i++) s = nextSchedule(s, "again", TODAY);
    expect(s[2]).toBe(1.3);
  });
});

describe("today's list", () => {
  it("has the cards that are due, most overdue first, then new ones", () => {
    const p = progress([
      { id: "s0", schedule: [day(1), 3, 2.5, 0] },
      { id: "s1", schedule: [TODAY, 3, 2.5, 0] },
      { id: "s2", schedule: [day(-4), 3, 2.5, 0] },
    ]);
    expect(reviewList([makeSet(5)], p, [], TODAY).map((r) => r.card.id)).toEqual(["s2", "s1", "s3", "s4"]);
  });

  it("limits new cards a day, over all sets and after a break", () => {
    const sets = [makeSet(30, { id: "a" }), makeSet(30, { id: "b" })];
    expect(reviewList(sets, progress(), [], TODAY)).toHaveLength(20);
    const p = progress(
      [0, 1, 2].map((i) => ({ id: `a${i}`, started: TODAY, schedule: [day(1), 1, 2.5, 0] })),
      { newPerDay: 10 },
    );
    expect(reviewList(sets, p, [], TODAY)).toHaveLength(7);
    expect(reviewSummary(sets, p, [], TODAY)).toEqual({ due: 0, fresh: 7, total: 7 });
  });

  it("gives every set a share of the new cards", () => {
    const sets = [makeSet(30, { id: "a" }), makeSet(30, { id: "b" })];
    const from = new Set(reviewList(sets, progress(), [], TODAY).map((r) => r.set.id));
    expect(from).toEqual(new Set(["a", "b"]));
  });

  it("leaves out sets that are kept out of it, unless asked for that set", () => {
    const off = makeSet(3, { reviewOff: true });
    expect(reviewList([off], progress(), [], TODAY)).toEqual([]);
    expect(reviewList([off], progress(), [], TODAY, "s")).toHaveLength(3);
  });

  it("leaves out cards without a term or definition", () => {
    const set = makeSet(1);
    set.cards.push({ id: "empty", term: "x", definition: "" });
    expect(reviewList([set], progress(), [], TODAY)).toHaveLength(1);
  });
});

describe("studying for an exam", () => {
  const exam = (away: number, from = TODAY) => ({ date: day(away), from });

  it("spreads the cards over the days left and keeps the last one free", () => {
    const set = makeSet(50, { exam: exam(6) });
    expect(examPlan(set, progress(), [], TODAY)).toEqual({ date: day(6), daysLeft: 6, toCover: 50, perDay: 10, doneBy: day(4) });
    expect(reviewList([set], progress(), [], TODAY)).toHaveLength(10);
  });

  it("doesn't add more once today's share is done", () => {
    const set = makeSet(50, { exam: exam(6) });
    const done = Array.from({ length: 10 }, (_, i) => ({
      id: `s${i}`, started: TODAY, schedule: [day(1), 1, 2.5, 0] as [string, number, number, number],
    }));
    expect(reviewList([set], progress(done), [], TODAY)).toEqual([]);
    expect(reviewList([set], progress(done), [], day(1)).length).toBe(10 + 10);
  });

  it("catches up after a day without studying", () => {
    const set = makeSet(50, { exam: exam(6) });
    expect(reviewList([set], progress(), [], day(3))).toHaveLength(25);
    expect(reviewList([set], progress(), [], day(5))).toHaveLength(50);
    expect(reviewList([set], progress(), [], day(6))).toHaveLength(50);
  });

  it("brings cards from before the exam plan back too", () => {
    const set = makeSet(10, { exam: exam(6) });
    const old = set.cards.map((c) => ({ id: c.id, started: day(-90), schedule: [day(40), 60, 2.5, 0] as [string, number, number, number] }));
    expect(reviewList([set], progress(old), [], TODAY)).toHaveLength(2);
  });

  it("shows every card again before the exam, however well it's known", () => {
    const set = makeSet(1, { exam: exam(8) });
    const p = progress([{ id: "s0", started: TODAY, schedule: [day(30), 30, 2.5, 0] }]);
    expect(reviewList([set], p, [], day(3))).toHaveLength(0);
    expect(reviewList([set], p, [], day(4))).toHaveLength(1);
  });

  it("says when a card really comes back", () => {
    expect(comesBack(makeSet(1, { exam: exam(8) }), [day(30), 30, 2.5, 0], [], TODAY)).toBe(day(4));
    expect(comesBack(makeSet(1), [day(30), 30, 2.5, 0], [], TODAY)).toBe(day(30));
  });

  it("is an ordinary set again after the exam", () => {
    const set = makeSet(50, { exam: exam(-1, day(-9)) });
    expect(examPlan(set, progress(), [], TODAY)).toBeNull();
    expect(reviewList([set], progress(), [], TODAY)).toHaveLength(20);
  });

  it("follows the date of its task, which Canvas can move", () => {
    const set = makeSet(1, { exam: { ...exam(5), taskId: "canvas-1" } });
    const task = { id: "canvas-1", date: day(9) } as WorkspaceItem;
    expect(examDate(set, [task])).toBe(day(9));
    expect(examDate(set, [])).toBe(day(5));
  });

  it("only counts a set as an exam while it is ahead", () => {
    expect(examState(makeSet(1), [], TODAY)).toBeNull();
    expect(examState(makeSet(1, { exam: exam(0) }), [], TODAY)).toMatchObject({ daysLeft: 0 });
  });
});
