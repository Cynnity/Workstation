import { describe, expect, it } from "vitest";
import type { Highlight, NotebookPage } from "@/types/notebooks";
import { areaOf, cardFrom, fingerprint, forgottenPdfs, highlightAt, withHighlights, inOrder, PdfProblem, problemWords, readArea, tidyText } from "./pdfNotes";

const page = { left: 100, top: 50, width: 500, height: 1000 };
const rect = (left: number, top: number, width: number, height: number) => ({ left, top, width, height });
const highlight = (id: string, on: number, area?: string): Highlight => ({ id, page: on, area, text: id, color: "yellow", createdAt: 1 });

describe("where a highlight is", () => {
  it("is kept as parts of the page, so it fits at any zoom", () => {
    expect(areaOf([rect(150, 150, 250, 20)], page)).toBe("1000,1000,5000,200");
    expect(readArea("1000,1000,5000,200")).toEqual([{ left: 10, top: 10, width: 50, height: 2 }]);
  });

  it("joins the pieces of one line, and keeps lines apart", () => {
    const pieces = [rect(150, 150, 50, 20), rect(202, 151, 98, 19), rect(150, 180, 100, 20)];
    expect(readArea(areaOf(pieces, page)!)).toHaveLength(2);
    expect(areaOf(pieces, page)!.split(" ")[0]).toBe("1000,1000,3000,200");
  });

  it("doesn't join two columns", () => {
    expect(readArea(areaOf([rect(110, 150, 180, 20), rect(360, 150, 180, 20)], page)!)).toHaveLength(2);
  });

  it("leaves out empty pieces and what is outside of the page", () => {
    expect(areaOf([rect(150, 150, 0, 20), rect(150, 150, 50, 0)], page)).toBeUndefined();
    expect(areaOf([rect(50, 20, 600, 1200)], page)).toBe("0,0,10000,10000");
  });

  it("finds the highlight that was tapped, the smallest when they overlap", () => {
    const list = [highlight("big", 1, "0,0,9000,9000"), highlight("small", 1, "1000,1000,500,200"), highlight("other", 2, "0,0,9000,9000")];
    expect(highlightAt(list, 1, 0.12, 0.11)?.id).toBe("small");
    expect(highlightAt(list, 1, 0.5, 0.5)?.id).toBe("big");
    expect(highlightAt(list, 1, 0.95, 0.95)).toBeUndefined();
  });
});

it("changes the color when the same words are highlighted again", () => {
  const list = [{ ...highlight("a", 1, "0,0,9,9"), note: "Exam" }, highlight("b", 2, "0,0,9,9")];
  const again = withHighlights(list, [{ ...highlight("new", 1, "0,0,9,9"), color: "pink" }]);
  expect(again).toEqual([{ ...list[0], color: "pink" }, list[1]]);
  expect(withHighlights(list, [highlight("c", 1, "5,5,9,9")]).map((h) => h.id)).toEqual(["a", "b", "c"]);
});

it("lists highlights from the first page to the last, top to bottom", () => {
  const list = [highlight("c", 2, "0,100,1,1"), highlight("b", 1, "0,500,1,1"), highlight("a", 1, "0,20,1,1"), highlight("page note", 2)];
  expect(inOrder(list).map((h) => h.id)).toEqual(["a", "b", "page note", "c"]);
});

it("makes one line of highlighted text, without the hyphens at line ends", () => {
  expect(tidyText("The capaci-\ntor  stores\nenergy")).toBe("The capacitor stores energy");
  expect(tidyText("well-known 3-\n4 parts")).toBe("well-known 3- 4 parts");
});

describe("turning a highlight into a card", () => {
  it("splits a definition into its two sides", () => {
    expect(cardFrom("Inductor: stores energy in a magnetic field")).toEqual({ term: "Inductor", definition: "stores energy in a magnetic field" });
    expect(cardFrom("Ohm’s law – voltage is current times resistance").term).toBe("Ohm’s law");
    expect(cardFrom("A capacitor is a part that stores charge.")).toEqual({ term: "A capacitor", definition: "a part that stores charge." });
  });

  it("otherwise leaves the question to you", () => {
    expect(cardFrom("Remember to check the units")).toEqual({ term: "", definition: "Remember to check the units" });
    expect(cardFrom("At 10:30 we stopped")).toEqual({ term: "", definition: "At 10:30 we stopped" });
  });
});

it("gives the same contents the same fingerprint, whatever the file is called", async () => {
  const bytes = (text: string) => new TextEncoder().encode(text).buffer as ArrayBuffer;
  expect(await fingerprint(bytes("abc"))).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  expect(await fingerprint(bytes("abd"))).not.toBe(await fingerprint(bytes("abc")));
});

it("never shows technical words when a PDF can't be opened", () => {
  expect(problemWords(new PdfProblem("This file isn’t a PDF."))).toBe("This file isn’t a PDF.");
  expect(problemWords(new DOMException("full", "QuotaExceededError"))).toContain("enough room");
  expect(problemWords(new TypeError("Failed to fetch dynamically imported module"))).toContain("internet connection");
});

it("only lets go of PDFs whose pages were all deleted a month ago", () => {
  const day = 86_400_000;
  const made = (id: string, print: string, deletedAt?: number): NotebookPage => ({
    id, bookId: "c", kind: "pdf", title: id, createdAt: 0, deletedAt, pdf: { print, name: id, pages: 1 },
  });
  const pages = [made("1", "old", 1), made("2", "recent", 30 * day), made("3", "shared", 1), made("4", "shared"), made("5", "kept")];
  expect(forgottenPdfs(pages, 40 * day)).toEqual(["old"]);
});
