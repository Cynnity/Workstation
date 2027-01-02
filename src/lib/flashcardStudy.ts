import { sameAnswer } from "@/lib/flashcards";
import type { Flashcard, LearnStage } from "@/types/flashcards";

type Random = () => number;
/** Which side is asked for */
export type AnswerSide = "term" | "definition";

const CHOICES = 4;
const ROUND = 7;
const PAIRS = 6;
/** Longer texts are cut off on a tile */
const TILE_TEXT = 70;

export function shuffled<T>(list: readonly T[], random: Random = Math.random): T[] {
  const next = [...list];
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

const otherSide = (side: AnswerSide): AnswerSide => (side === "term" ? "definition" : "term");

/** Cards that can be asked about in writing */
export const askable = (cards: Flashcard[]) => cards.filter((c) => c.term && c.definition);

/** Answers of other cards that are wrong for this one */
function wrongAnswers(card: Flashcard, cards: Flashcard[], answer: AnswerSide, count: number, random: Random): string[] {
  const prompt = otherSide(answer);
  const wrong: string[] = [];
  for (const other of shuffled(askable(cards), random)) {
    if (wrong.length === count) break;
    if (sameAnswer(other[prompt], card[prompt]) || sameAnswer(other[answer], card[answer])) continue;
    if (!wrong.some((w) => sameAnswer(w, other[answer]))) wrong.push(other[answer]);
  }
  return wrong;
}

/** The right answer among up to three others, or null when there is nothing to choose from. */
export function choicesFor(card: Flashcard, cards: Flashcard[], answer: AnswerSide, random: Random = Math.random) {
  const wrong = wrongAnswers(card, cards, answer, CHOICES - 1, random);
  return wrong.length > 0 ? shuffled([card[answer], ...wrong], random) : null;
}

/** The next few cards of Learn: ones that were started first. Empty when everything is learned. */
export function learnRound(
  cards: Flashcard[],
  stages: Record<string, LearnStage | undefined>,
  random: Random = Math.random,
): Flashcard[] {
  const mixed = shuffled(askable(cards), random);
  const at = (stage: LearnStage) => mixed.filter((c) => (stages[c.id] ?? 0) === stage);
  return shuffled([...at(1), ...at(0)].slice(0, ROUND), random);
}

/** Right: from choosing to typing to learned. Wrong: back to choosing, a few cards later. */
export function answerStep(queue: string[], stage: LearnStage, right: boolean): { stage: LearnStage; queue: string[] } {
  const [card, ...rest] = queue;
  if (!right) return { stage: 0, queue: [...rest.slice(0, 3), card, ...rest.slice(3)] };
  return stage === 0 ? { stage: 1, queue: [...rest, card] } : { stage: 2, queue: rest };
}

export type QuestionKind = "choice" | "truth" | "written";

interface QuestionBase {
  id: string;
  card: Flashcard;
  prompt: string;
  answer: string;
}
export type Question = QuestionBase &
  (
    | { kind: "written" }
    | { kind: "choice"; choices: string[] }
    | { kind: "truth"; shown: string; isTrue: boolean }
  );

export interface TestOptions {
  count: number;
  kinds: QuestionKind[];
  answer: AnswerSide;
}

export function makeTest(cards: Flashcard[], { count, kinds, answer }: TestOptions, random: Random = Math.random): Question[] {
  return shuffled(askable(cards), random)
    .slice(0, count)
    .map((card, i): Question => {
      const base = { id: card.id, card, prompt: card[otherSide(answer)], answer: card[answer] };
      const kind = kinds[i % kinds.length] ?? "written";
      if (kind === "choice") {
        const choices = choicesFor(card, cards, answer, random);
        if (choices) return { ...base, kind, choices };
      }
      if (kind === "truth") {
        const wrong = random() < 0.5 ? wrongAnswers(card, cards, answer, 1, random)[0] : undefined;
        return { ...base, kind, shown: wrong ?? base.answer, isTrue: wrong === undefined };
      }
      return { ...base, kind: "written" };
    });
}

export function isRight(question: Question, given: string | undefined): boolean {
  if (given === undefined) return false;
  if (question.kind === "truth") return given === String(question.isTrue);
  if (question.kind === "choice") return given === question.answer;
  return sameAnswer(given, question.answer);
}

/** `accepted` are answers the user marked right themself. */
export function gradeTest(test: Question[], answers: Record<string, string | undefined>, accepted: string[]) {
  const missed = test.filter((q) => !isRight(q, answers[q.id]) && !accepted.includes(q.id));
  const right = test.length - missed.length;
  return { right, total: test.length, percent: test.length ? Math.round((right / test.length) * 100) : 0, missed };
}

export interface Tile {
  key: string;
  /** The card both tiles of a pair belong to */
  pair: string;
  text: string;
}

/** Both sides of up to six cards, mixed. No two tiles look the same. */
export function matchTiles(cards: Flashcard[], random: Random = Math.random): Tile[] {
  const tiles: Tile[] = [];
  const isNew = (text: string) => !tiles.some((t) => sameAnswer(t.text, text));
  const mixed = shuffled(askable(cards), random);
  const fits = (c: Flashcard) => c.term.length <= TILE_TEXT && c.definition.length <= TILE_TEXT;
  for (const card of [...mixed.filter(fits), ...mixed.filter((c) => !fits(c))]) {
    if (tiles.length === PAIRS * 2) break;
    if (!isNew(card.term) || !isNew(card.definition) || sameAnswer(card.term, card.definition)) continue;
    tiles.push(
      { key: `${card.id}-term`, pair: card.id, text: card.term },
      { key: `${card.id}-definition`, pair: card.id, text: card.definition },
    );
  }
  return shuffled(tiles, random);
}
