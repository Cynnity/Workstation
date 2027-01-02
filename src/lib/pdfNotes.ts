import type { Highlight, NotebookPage, PdfNotesState } from "@/types/notebooks";

export const pdfNotesFile = (pageId: string) => `pdf-notes-${pageId}.json`;
export const emptyPdfNotes = (): PdfNotesState => ({ version: 1, updatedAt: 0, highlights: [] });

/** Something about a PDF that its owner can do something about, in words for the screen */
export class PdfProblem extends Error {}
export const problemWords = (error: unknown): string => {
  if (error instanceof PdfProblem) return error.message;
  if ((error as Error)?.name === "QuotaExceededError") return "There isn’t enough room on this device for this PDF.";
  return "The PDF couldn’t be opened. Check your internet connection and try again.";
};

interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}
const WHOLE = 10_000;

/** Text in a PDF comes in many pieces. Those of one line become one box. */
function joinLines(rects: Rect[]): Rect[] {
  const lines: Rect[] = [];
  for (const r of [...rects].sort((a, b) => a.top - b.top || a.left - b.left)) {
    const line = lines.find((l) => {
      const overlap = Math.min(l.top + l.height, r.top + r.height) - Math.max(l.top, r.top);
      const gap = Math.max(r.left - (l.left + l.width), l.left - (r.left + r.width));
      return overlap > Math.min(l.height, r.height) / 2 && gap < Math.max(l.height, r.height) * 1.5;
    });
    if (!line) {
      lines.push({ ...r });
      continue;
    }
    const [right, bottom] = [Math.max(line.left + line.width, r.left + r.width), Math.max(line.top + line.height, r.top + r.height)];
    line.left = Math.min(line.left, r.left);
    line.top = Math.min(line.top, r.top);
    line.width = right - line.left;
    line.height = bottom - line.top;
  }
  return lines;
}

/** From boxes on the screen to parts of the page they're on. Nothing when there's nothing to see. */
export function areaOf(rects: Rect[], page: Rect): string | undefined {
  const inside = rects.flatMap((r) => {
    const [left, top] = [Math.max(r.left, page.left), Math.max(r.top, page.top)];
    const width = Math.min(r.left + r.width, page.left + page.width) - left;
    const height = Math.min(r.top + r.height, page.top + page.height) - top;
    return width > 1 && height > 1 ? [{ left, top, width, height }] : [];
  });
  const part = (value: number, whole: number) => Math.round((value / whole) * WHOLE);
  return (
    joinLines(inside)
      .map((r) =>
        [part(r.left - page.left, page.width), part(r.top - page.top, page.height), part(r.width, page.width), part(r.height, page.height)].join(","),
      )
      .join(" ") || undefined
  );
}

/** In percent of the page, ready to draw */
export const readArea = (area: string): Rect[] =>
  area.split(" ").map((box) => {
    const [left, top, width, height] = box.split(",").map((n) => Number(n) / (WHOLE / 100));
    return { left, top, width, height };
  });

/** `x` and `y` are between 0 and 1. */
export function highlightAt(highlights: Highlight[], page: number, x: number, y: number): Highlight | undefined {
  const [px, py] = [x * 100, y * 100];
  const size = (h: Highlight) => readArea(h.area!).reduce((sum, r) => sum + r.width * r.height, 0);
  return highlights
    .filter(
      (h) =>
        h.page === page &&
        h.area &&
        readArea(h.area).some((r) => px >= r.left && px <= r.left + r.width && py >= r.top && py <= r.top + r.height),
    )
    .sort((a, b) => size(a) - size(b))[0];
}

const sameWords = (a: Highlight) => (b: Highlight) => Boolean(a.area) && a.page === b.page && a.area === b.area;

/** Highlighting the same words again only changes their color. */
export function withHighlights(list: Highlight[], made: Highlight[]): Highlight[] {
  const changed = list.map((h) => {
    const again = made.find(sameWords(h));
    return again ? { ...h, color: again.color } : h;
  });
  return [...changed, ...made.filter((h) => !list.some(sameWords(h)))];
}

/** From the first page to the last. A note about the whole page comes before the rest of it. */
export function inOrder(highlights: Highlight[]): Highlight[] {
  const top = (h: Highlight) => (h.area ? Math.min(...readArea(h.area).map((r) => r.top)) : -1);
  return [...highlights].sort((a, b) => a.page - b.page || top(a) - top(b) || a.createdAt - b.createdAt);
}

export const tidyText = (text: string) =>
  text.replace(/(\p{L})[-\u00AD]\s*\n\s*(\p{Ll})/gu, "$1$2").replace(/\s+/g, " ").trim();

/** Guesses the two sides of a card: "Term: what it means" or "A term is what it means". */
export function cardFrom(text: string): { term: string; definition: string } {
  const match = /^(.{2,60}?)(?::| [–—-]) +(\S.*)$/.exec(text) ?? /^(.{2,40}?) (?:is|are|means) (\S.*)$/.exec(text);
  return match ? { term: match[1].trim(), definition: match[2] } : { term: "", definition: text };
}

export async function fingerprint(contents: ArrayBuffer): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", contents));
  return [...hash].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

const KEPT_FOR = 30 * 86_400_000;
/** PDFs that no page needs any more. A deleted page can be put back, so its PDF stays for a month. */
export function forgottenPdfs(pages: NotebookPage[], now: number): string[] {
  const needed = new Set<string>();
  const old = new Set<string>();
  for (const { pdf, deletedAt } of pages) {
    if (!pdf) continue;
    (deletedAt && now - deletedAt > KEPT_FOR ? old : needed).add(pdf.print);
  }
  return [...old].filter((print) => !needed.has(print));
}
