import { describe, expect, it } from "vitest";
import type { Mark, PartMark, PenMark, ShapeMark } from "@/types/notebooks";
import {
  boundsOf,
  GRID,
  hits,
  movedBy,
  PAGE_HEIGHT,
  PAGE_WIDTH,
  PARTS,
  pageHeight,
  penMark,
  placePart,
  pointsOf,
  redo,
  shapeMark,
  snap,
  turned,
  undo,
  withSteps,
  type Step,
} from "./sketch";
import { mergeJson } from "./sync/merge";

const STYLE = { color: "ink" as const, size: 8 };
const pen = (...points: number[]) => penMark(points, STYLE) as PenMark;
const line = (x1: number, y1: number, x2: number, y2: number) => shapeMark("line", [x1, y1], [x2, y2], STYLE) as ShapeMark;

describe("drawing", () => {
  it("keeps the points of a line as text and reads them back", () => {
    const mark = pen(10.4, 20.6, 300, 50, 400, 900);
    expect(mark.points).toBe("10,21 300,50 400,900");
    expect(pointsOf(mark)).toEqual([10, 21, 300, 50, 400, 900]);
  });

  it("leaves out points that make no difference, but never the ends", () => {
    const straight = Array.from({ length: 101 }, (_, i) => [i * 10, i * 10]).flat();
    expect(pointsOf(pen(...straight))).toEqual([0, 0, 1000, 1000]);
    const corner = pen(0, 0, 250, 0, 500, 0, 500, 250, 500, 500);
    expect(pointsOf(corner)).toEqual([0, 0, 500, 0, 500, 500]);
  });

  it("keeps a dot", () => {
    expect(pointsOf(pen(100, 100))).toEqual([100, 100]);
  });

  it("puts shapes on the grid, so wires meet parts", () => {
    expect(snap(GRID * 2 + 5)).toBe(GRID * 2);
    const wire = line(GRID + 4, GRID - 4, GRID * 5 + 9, GRID + 6);
    expect([wire.x1, wire.y1, wire.x2, wire.y2]).toEqual([GRID, GRID, GRID * 5, GRID]);
  });

  it("makes nothing of a shape without a size", () => {
    expect(shapeMark("line", [10, 10], [12, 12], STYLE)).toBeNull();
    expect(shapeMark("box", [0, 0], [GRID * 4, 5], STYLE)).toBeNull();
  });

  it("gives every part ends that are on the grid", () => {
    for (const [name, part] of Object.entries(PARTS)) {
      for (const [x, y] of part.ends) expect([name, x % GRID, y % GRID].map(String)).toEqual([name, "0", "0"].map(String));
    }
  });

  it("turns a part in quarters, back to where it was", () => {
    let part = placePart("resistor", [100, 100], STYLE);
    expect(boundsOf(part).width).toBeGreaterThan(boundsOf(part).height);
    part = turned(part) as PartMark;
    expect(part.turn).toBe(1);
    expect(boundsOf(part).width).toBeLessThan(boundsOf(part).height);
    for (let i = 0; i < 3; i++) part = turned(part) as PartMark;
    expect(part.turn).toBe(0);
  });
});

describe("touching what was drawn", () => {
  it("finds a pen line between its points", () => {
    const mark = pen(0, 0, 1000, 1000);
    expect(hits(mark, 500, 510, 20)).toBe(true);
    expect(hits(mark, 500, 700, 20)).toBe(false);
  });

  it("finds a box or circle at its edge, not in the middle", () => {
    for (const kind of ["box", "circle"] as const) {
      const mark = shapeMark(kind, [0, 0], [GRID * 10, GRID * 10], STYLE) as Mark;
      expect(hits(mark, GRID * 5, 0, 20)).toBe(true);
      expect(hits(mark, GRID * 5, GRID * 5, 20)).toBe(false);
    }
  });

  it("finds a part anywhere on it", () => {
    const part = placePart("opamp", [600, 600], STYLE);
    expect(hits(part, 600, 600, 5)).toBe(true);
    expect(hits(part, 1200, 600, 5)).toBe(false);
  });

  it("moves each kind", () => {
    expect(pointsOf(movedBy(pen(0, 0, 50, 900), 10, 20) as PenMark)).toEqual([10, 20, 60, 920]);
    expect(movedBy(line(0, 0, GRID, GRID), GRID, 0)).toMatchObject({ x1: GRID, y1: 0, x2: GRID * 2, y2: GRID });
    expect(movedBy(placePart("lamp", [0, 0], STYLE), GRID, GRID)).toMatchObject({ x: GRID, y: GRID });
  });

  it("gives more room below as the page fills up", () => {
    expect(pageHeight([])).toBe(PAGE_HEIGHT);
    expect(pageHeight([pen(0, 0, PAGE_WIDTH, 300)])).toBe(PAGE_HEIGHT);
    expect(pageHeight([pen(0, 0, 10, PAGE_HEIGHT - 50)])).toBeGreaterThan(PAGE_HEIGHT);
  });
});

describe("undo", () => {
  const [a, b, c] = [pen(0, 0, 9, 90), pen(1, 1, 8, 80), pen(2, 2, 7, 70)];

  it("takes back a drawn line and can do it again", () => {
    const step: Step = [{ after: c }];
    const marks = withSteps([a, b], step);
    expect(marks).toEqual([a, b, c]);
    expect(undo(marks, step)).toEqual([a, b]);
    expect(redo([a, b], step)).toEqual([a, b, c]);
  });

  it("puts back several erased lines where they were", () => {
    const step: Step = [{ before: a, index: 0 }, { before: b, index: 1 }];
    const marks = withSteps([a, b, c], step);
    expect(marks).toEqual([c]);
    expect(undo(marks, step)).toEqual([a, b, c]);
  });

  it("takes back a move without changing the order", () => {
    const moved = movedBy(b, 50, 50);
    const step: Step = [{ before: b, after: moved }];
    const marks = withSteps([a, b, c], step);
    expect(marks).toEqual([a, moved, c]);
    expect(undo(marks, step)).toEqual([a, b, c]);
  });

  it("leaves what was drawn on another device in between alone", () => {
    const step: Step = [{ after: b }];
    expect(undo([a, b, c], step)).toEqual([a, c]);
    // It was erased there already
    expect(undo([a, c], step)).toEqual([a, c]);
  });
});

it("keeps what two devices drew on the same sketch", () => {
  const [a, b, c] = [pen(0, 0, 9, 90), pen(1, 1, 8, 80), pen(2, 2, 7, 70)];
  const state = (marks: Mark[], updatedAt: number) => ({ version: 1, updatedAt, marks });
  const merged = mergeJson(state([a], 1), state([a, b], 2), state([c], 3)) as { marks: Mark[] };
  expect(merged.marks.map((m) => m.id).sort()).toEqual([b.id, c.id].sort());
});
