import { describe, expect, it } from "vitest";
import { mergeFile, mergeJson, mergeText } from "./merge";

const list = (...ids: string[]) => ids.map((id) => ({ id }));

describe("mergeJson", () => {
  it("keeps additions from both sides", () => {
    const base = { items: list("a", "b") };
    const merged = mergeJson(
      base,
      { items: list("new-here", "a", "b") },
      { items: list("a", "b", "new-there") },
    );
    expect(merged).toEqual({ items: list("new-here", "a", "b", "new-there") });
  });

  it("applies a delete on one side but lets an edit win over it", () => {
    const base = [
      { id: "a", v: 1 },
      { id: "b", v: 1 },
    ];
    expect(mergeJson(base, [base[1]], base)).toEqual([base[1]]);
    const edited = [{ id: "a", v: 2 }, base[1]];
    expect(mergeJson(base, [base[1]], edited)).toEqual(edited);
  });

  it("combines edits to different fields of one item", () => {
    const base = [{ id: "a", title: "x", status: "To Do" }];
    expect(
      mergeJson(
        base,
        [{ id: "a", title: "y", status: "To Do" }],
        [{ id: "a", title: "x", status: "Done" }],
      ),
    ).toEqual([{ id: "a", title: "y", status: "Done" }]);
  });

  it("prefers the later edit when both changed the same field", () => {
    const base = [{ id: "a", t: "0", updatedAt: 1 }];
    const older = [{ id: "a", t: "old", updatedAt: 2 }];
    const newer = [{ id: "a", t: "new", updatedAt: 3 }];
    expect(mergeJson(base, older, newer)).toEqual(newer);
    expect(mergeJson(base, newer, older)).toEqual(newer);
  });

  it("follows the side that reordered the list", () => {
    const base = list("a", "b", "c");
    expect(mergeJson(base, list("c", "a", "b"), list("a", "b", "c", "d"))).toEqual(
      list("c", "d", "a", "b"),
    );
  });

  it("moves an item between two lists without duplicating it", () => {
    const stop = { id: "s" };
    const base = { days: [{ id: "1", stops: [stop] }, { id: "2", stops: [] }] };
    const moved = { days: [{ id: "1", stops: [] }, { id: "2", stops: [stop] }] };
    expect(mergeJson(base, moved, { ...base, name: "x" })).toEqual({
      ...moved,
      name: "x",
    });
  });
});

describe("mergeText", () => {
  it("takes the side that changed", () => {
    expect(mergeText("pages/a.md", "x", "x", "y")).toBe("y");
    expect(mergeText("pages/a.md", "x", "y", "x")).toBe("y");
  });

  it("keeps both versions once, however often it runs", () => {
    const merged = mergeText("pages/a.md", "x", "mine", "theirs");
    expect(merged).toContain("mine");
    expect(merged).toContain("theirs");
    expect(mergeText("pages/a.md", "x", merged, "theirs")).toBe(merged);
  });
});

it("refuses to merge data saved by a different app version", () => {
  expect(() =>
    mergeFile("data/a.json", null, '{"version":1}', '{"version":2}'),
  ).toThrow(/different version/);
});
