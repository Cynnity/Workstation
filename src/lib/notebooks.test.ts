import { describe, expect, it } from "vitest";
import type { HubClass } from "@/types/hub";
import { addPage, changePage, emptyNotebooks, listNotebooks, newTitle, previewOf } from "./notebooks";
import { mergeJson } from "./sync/merge";

const course = (id: string, name: string): HubClass => ({ id, name, days: [1], start: "09:00", end: "10:00" });
const physics = course("c1", "Physics");
const circuits = course("c2", "Circuits");
const page = (id: string, createdAt: number) => ({ id, kind: "note" as const, title: id, createdAt });

describe("notebooks", () => {
  it("has one for every class, also before anything is in it", () => {
    const books = listNotebooks(emptyNotebooks(), [physics, circuits]);
    expect(books.map((b) => [b.name, b.pages.length])).toEqual([["Physics", 0], ["Circuits", 0]]);
  });

  it("shows the newest page first", () => {
    let state = addPage(emptyNotebooks(), physics, page("a", 1));
    state = addPage(state, physics, page("b", 2));
    expect(listNotebooks(state, [physics])[0].pages.map((p) => p.id)).toEqual(["b", "a"]);
  });

  it("keeps a notebook whose class was removed, after the others", () => {
    const state = addPage(emptyNotebooks(), physics, page("a", 1));
    const books = listNotebooks(state, [circuits]);
    expect(books.map((b) => [b.name, b.past])).toEqual([["Circuits", false], ["Physics", true]]);
  });

  it("drops a past notebook from the list once all its pages are deleted", () => {
    const state = changePage(addPage(emptyNotebooks(), physics, page("a", 1)), "a", { deletedAt: 5 });
    expect(listNotebooks(state, [])).toEqual([]);
  });

  it("uses the class's new name after it was renamed", () => {
    const state = addPage(emptyNotebooks(), physics, page("a", 1));
    expect(listNotebooks(state, [{ ...physics, name: "Physics II" }])[0].name).toBe("Physics II");
  });

  it("lists deleted pages apart, last deleted first, and can put them back", () => {
    let state = emptyNotebooks();
    for (const [i, id] of ["a", "b", "c"].entries()) state = addPage(state, physics, page(id, i));
    state = changePage(changePage(state, "a", { deletedAt: 10 }), "b", { deletedAt: 20 });
    const [book] = listNotebooks(state, [physics]);
    expect(book.pages.map((p) => p.id)).toEqual(["c"]);
    expect(book.deleted.map((p) => p.id)).toEqual(["b", "a"]);
    const back = listNotebooks(changePage(state, "b", { deletedAt: undefined }), [physics])[0];
    expect(back.pages.map((p) => p.id)).toEqual(["c", "b"]);
  });

  it("keeps pages added on two devices at the same time", () => {
    const base = addPage(emptyNotebooks(), physics, page("a", 1));
    const merged = mergeJson(base, addPage(base, physics, page("b", 2)), addPage(base, circuits, page("c", 3)));
    const books = listNotebooks(merged as typeof base, [physics, circuits]);
    expect(books.map((b) => b.pages.map((p) => p.id))).toEqual([["b", "a"], ["c"]]);
  });

  it("names a page after the day it was made", () => {
    expect(newTitle("note", "2027-01-06")).toBe("Notes, Jan 6");
    expect(newTitle("sketch", "2027-01-06")).toBe("Sketch, Jan 6");
  });

  it("previews the first words of a note on one line", () => {
    expect(previewOf("  Ohm's law\n\n V = IR ")).toBe("Ohm's law V = IR");
    expect(previewOf("x".repeat(500))).toHaveLength(200);
  });
});
