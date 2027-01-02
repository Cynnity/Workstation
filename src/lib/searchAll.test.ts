import { expect, it } from "vitest";
import { searchAll, type SearchSources } from "./searchAll";
import type { WorkspaceItem } from "@/types/records";

const task = (id: string, title: string, date: string, excerpt = "") =>
  ({ id, title, date, excerpt, tag: "" }) as WorkspaceItem;
const sources = {
  tasks: [
    task("1", "Buy ramen", "2026-12-01"),
    task("2", "Ramen night", "2026-12-02"),
    task("3", "Groceries", "2026-12-03", "noodles and ramen eggs"),
  ],
  journal: [],
  cards: [{ id: "c", name: "Flabébé", setName: "Flashfire", number: "63" }],
  expenses: [{ id: "e", merchant: "Ramen bar", amount: 14, date: "2026-12-05" }],
  trip: { days: [], bookings: [{ id: "b", title: "Hotel Gracery", type: "Hotel", confirmation: "X7Q2", date: "" }] },
  shopping: [{ id: "s1", name: "Miku figure", store: "Mandarake", quantity: 1, createdAt: 0 }],
  shelf: {
    series: [{ id: "m1", title: "Frieren", titleJa: "葬送のフリーレン", addedAt: 0 }],
    volumes: [1, 2, 4].map((number) => ({ id: `v${number}`, seriesId: "m1", language: "ja", number, addedAt: 0 })),
    merch: [{ id: "p1", name: "Acrylic stand", from: "Hatsune", quantity: 1, addedAt: 0 }],
  },
  pages: [
    { id: "n1", bookId: "c1", kind: "note" as const, title: "Notes, Jan 6", excerpt: "Kirchhoff's laws", createdAt: 1 },
    { id: "n2", bookId: "c1", kind: "note" as const, title: "Kirchhoff draft", createdAt: 2, deletedAt: 3 },
  ],
  books: new Map([["c1", "Circuits"]]),
  flashcards: [{ id: "set1", title: "Cell biology", cards: [{ id: "k1", term: "Ribosome", definition: "makes proteins" }], createdAt: 0 }],
  shows: [],
  habits: [],
  games: [{ id: "g1", title: "Hollow Knight", status: "want", addedAt: 0 }],
  hub: {
    links: [{ id: "l1", title: "Canvas", url: "https://school.instructure.com/", group: "College" }],
    classes: [],
    wishes: [],
  },
} as unknown as SearchSources;

it("ranks titles that start with the words, then newest", () => {
  expect(searchAll("ramen", sources).map((f) => f.id)).toEqual(["e", "2", "1", "3"]);
});
it("ignores accents and finds details such as booking codes", () => {
  expect(searchAll("flabebe 63", sources).map((f) => f.id)).toEqual(["c"]);
  expect(searchAll("x7q2", sources).map((f) => f.id)).toEqual(["b"]);
  expect(searchAll("r", sources)).toEqual([]);
});
it("finds things to buy by name or store", () => {
  expect(searchAll("mandarake", sources)).toMatchObject([{ kind: "buy", id: "s1", detail: "Mandarake" }]);
});
it("finds notebook pages by what's in them or their class, but not deleted ones", () => {
  expect(searchAll("kirchhoff", sources)).toMatchObject([{ kind: "page", id: "n1", detail: "Circuits" }]);
  expect(searchAll("circuits", sources).map((f) => f.id)).toEqual(["n1"]);
});

it("finds sets of flashcards, and cards by either side", () => {
  expect(searchAll("cell bio", sources)).toMatchObject([{ kind: "flashcards", id: "set1", detail: "1 card" }]);
  expect(searchAll("proteins", sources)).toMatchObject([{ kind: "flashcard", id: "k1", title: "Ribosome", detail: "Cell biology" }]);
});

it("finds manga by either title and says which volumes you have", () => {
  for (const words of ["frieren", "フリーレン"]) {
    expect(searchAll(words, sources)[0]).toMatchObject({ kind: "manga", id: "m1", detail: "Japanese 1–2, 4" });
  }
  expect(searchAll("hatsune", sources)[0]).toMatchObject({ kind: "merch", id: "p1" });
});
