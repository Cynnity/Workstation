import { pictureFiles, shrinkPicture } from "@/lib/pictures";
import type { Flashcard } from "@/types/flashcards";

export const flashcardPictures = pictureFiles("flashcard-photo");

export const readFlashcardPicture = (file: Blob) =>
  shrinkPicture(file, {
    idPrefix: "pic",
    maxSide: 900,
    quality: 0.8,
    problem: "That picture can't be opened. Try another one.",
  });

export type CardText = Pick<Flashcard, "term" | "definition">;

/** Tabs separate term and definition in a file, so a card never holds one. */
export const tidy = (text: string) => text.replace(/\r\n?/g, "\n").replace(/\t/g, " ").trim();

const termKey = (term: string) => tidy(term).normalize("NFKC").toLowerCase().replace(/\s+/g, " ");

export interface ImportFormat {
  /** Between a term and its definition */
  separator: string;
  /** Between two cards */
  between: string;
}

export interface ImportProblem {
  line: number;
  text: string;
  /** What is missing */
  reason: "separator" | "term" | "definition";
}

/** Reads one card per line (or per `between`). What can't be read is listed, never dropped quietly. */
export function importCards(
  source: string,
  { separator, between }: ImportFormat,
): { cards: CardText[]; problems: ImportProblem[]; copies: number } {
  const sep = separator || "\t";
  const gap = between || "\n";
  let text = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (gap === "\n\n") text = text.replace(/\n[ \t]+(?=\n)/g, "\n");

  const cards: CardText[] = [];
  const problems: ImportProblem[] = [];
  const seen = new Set<string>();
  let copies = 0;
  let at = 0;
  let line = 1;
  let counted = 0;
  const lineOf = (index: number) => {
    for (; counted < index; counted++) if (text[counted] === "\n") line++;
    return line;
  };

  const find = (what: string, from: number) => {
    const index = text.indexOf(what, from);
    return index === -1 ? text.length : index;
  };
  /**
   * Spreadsheets put quotes around a cell with a line break, and double the
   * quotes in it. Any other quotes belong to the card.
   */
  const quoted = (from: number): { value: string; end: number } | null => {
    const match = /^"((?:[^"]|"")*)"/.exec(text.slice(from, text[from] === '"' ? undefined : from));
    if (!match) return null;
    const end = from + match[0].length;
    if (end < text.length && !text.startsWith(sep, end) && !text.startsWith(gap, end)) return null;
    const [, inner] = match;
    const [hasGap, hasSep] = [inner.includes(gap) || inner.includes("\n"), inner.includes(sep)];
    if ((hasGap && hasSep) || !(hasGap || hasSep || inner.includes('""'))) return null;
    return { value: inner.replace(/""/g, '"'), end };
  };

  while (at < text.length) {
    const start = at;
    const termCell = quoted(at);
    const termEnd = termCell?.end ?? Math.min(find(sep, at), find(gap, at));
    const hasSep = text.startsWith(sep, termEnd) && termEnd < text.length;
    const definitionStart = termEnd + sep.length;
    const definitionCell = hasSep ? quoted(definitionStart) : null;
    const end = definitionCell?.end ?? find(gap, hasSep ? definitionStart : termEnd);
    at = end + gap.length;

    const whole = text.slice(start, end);
    if (!whole.trim()) continue;
    const term = tidy(termCell?.value ?? text.slice(start, termEnd));
    const definition = hasSep ? tidy(definitionCell?.value ?? text.slice(definitionStart, end)) : "";
    if (!hasSep || !term || !definition) {
      const blank = whole.length - whole.trimStart().length;
      problems.push({
        line: lineOf(start + blank),
        text: whole.trim(),
        reason: !hasSep ? "separator" : !term ? "term" : "definition",
      });
      continue;
    }
    const key = `${termKey(term)}\t${definition}`;
    if (seen.has(key)) {
      copies++;
      continue;
    }
    seen.add(key);
    cards.push({ term, definition });
  }
  return { cards, problems, copies };
}

const SEPARATORS = ["\t", " - ", " – ", " — ", ": ", " = ", ";", ","];

/** What stands between term and definition on most lines. A tab when nothing does. */
export function guessSeparator(text: string): string {
  const lines = text.split(/\r\n?|\n/).filter((l) => l.trim());
  const share = (sep: string) => lines.filter((l) => l.trim().includes(sep)).length / Math.max(1, lines.length);
  return SEPARATORS.find((sep) => share(sep) >= 0.8) ?? SEPARATORS.find((sep) => share(sep) >= 0.5) ?? "\t";
}

/** The same format `importCards` reads: one card per line, a tab in between. */
export function exportCards(cards: CardText[]): string {
  const cell = (text: string) => {
    const clean = tidy(text);
    return clean.includes("\n") || clean.startsWith('"') ? `"${clean.replace(/"/g, '""')}"` : clean;
  };
  return cards.map((c) => `${cell(c.term)}\t${cell(c.definition)}\n`).join("");
}

/** Short and the same on every device (cyrb53). */
function hash(text: string): string {
  let [a, b] = [0xdeadbeef, 0x41c6ce57];
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/**
 * Puts imported cards into a set. A card with the same term is updated and keeps
 * its id, so what you know about it stays; nothing is taken out.
 */
export function mergeCards(
  setId: string,
  existing: Flashcard[],
  incoming: CardText[],
): { cards: Flashcard[]; added: number; changed: number; same: number } {
  const texts = incoming.map((c) => ({ term: tidy(c.term), definition: tidy(c.definition) }));
  const byTerm = new Map<string, Flashcard[]>();
  for (const card of existing) {
    const key = termKey(card.term);
    byTerm.set(key, [...(byTerm.get(key) ?? []), card]);
  }
  /** Which card each text belongs to. Equal meanings first, then in order. */
  const matches = new Map<number, Flashcard>();
  const take = (pick: (cards: Flashcard[], text: CardText) => number) =>
    texts.forEach((text, i) => {
      const cards = byTerm.get(termKey(text.term));
      if (matches.has(i) || !cards?.length) return;
      const index = pick(cards, text);
      if (index !== -1) matches.set(i, cards.splice(index, 1)[0]);
    });
  take((cards, text) => cards.findIndex((c) => c.definition === text.definition));
  take(() => 0);

  const updated = new Map<string, Flashcard>();
  const taken = new Set(existing.map((c) => c.id));
  const added: Flashcard[] = [];
  let same = 0;
  texts.forEach((text, i) => {
    const old = matches.get(i);
    if (old) {
      if (old.term === text.term && old.definition === text.definition) same++;
      else updated.set(old.id, { ...old, ...text });
      return;
    }
    const base = `card-${hash(`${setId}\n${termKey(text.term)}`)}`;
    let id = base;
    for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
    taken.add(id);
    added.push({ id, ...text });
  });
  return {
    cards: [...existing.map((c) => updated.get(c.id) ?? c), ...added],
    added: added.length,
    changed: updated.size,
    same,
  };
}

/** What is left of an answer without capitals, spacing and punctuation. */
function core(text: string): string {
  return (
    text
      .normalize("NFKC")
      .toLowerCase()
      .replace(/\u2212/g, "-")
      .replace(/(\d),(?=\d{3}(?!\d))/g, "$1")
      // In numbers these mean something: 3.5, 1/2, -5
      .replace(/(\d)[.,](?=\d)/g, "$1\u0001")
      .replace(/(\d)\/(?=\d)/g, "$1\u0002")
      .replace(/(^|[\s(=])-(?=\d)/g, "$1\u0003")
      .replace(/[\s\p{P}]/gu, "")
  );
}

export function sameAnswer(given: string, answer: string): boolean {
  const [a, b] = [core(given), core(answer)];
  return a || b ? a === b : given.trim() !== "" && given.trim() === answer.trim();
}

const SCRIPTS: [RegExp, string][] = [
  [/[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u, "ja-JP"],
  [/\p{Script=Hangul}/u, "ko-KR"],
  [/\p{Script=Cyrillic}/u, "ru-RU"],
  [/\p{Script=Greek}/u, "el-GR"],
  [/\p{Script=Arabic}/u, "ar-SA"],
  [/\p{Script=Hebrew}/u, "he-IL"],
  [/\p{Script=Thai}/u, "th-TH"],
];

/** The language a text has to be in, judging by its letters. Undefined means the device's own. */
export const cardLanguage = (text: string): string | undefined =>
  SCRIPTS.find(([letters]) => letters.test(text))?.[1];
