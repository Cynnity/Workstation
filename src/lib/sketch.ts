import { makeId } from "@/lib/id";
import type { Mark, PartKind, PartMark, PenMark, ShapeKind, ShapeMark, SketchState } from "@/types/notebooks";

/** A sketch is measured in its own units, so it looks the same on every screen. */
export const PAGE_WIDTH = 3000;
export const PAGE_HEIGHT = 4200;
/** Shapes and parts sit on this grid */
export const GRID = 60;

export type Point = [x: number, y: number];
type Style = Pick<Mark, "color" | "size">;
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const emptySketch = (): SketchState => ({ version: 1, updatedAt: 0, marks: [] });

/** To the nearest grid line, without the -0 that rounding can give */
export const snap = (value: number) => Math.round(value / GRID) * GRID || 0;

const distanceToLine = (px: number, py: number, x1: number, y1: number, x2: number, y2: number) => {
  const [dx, dy] = [x2 - x1, y2 - y1];
  const length = dx * dx + dy * dy;
  const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / length));
  return Math.hypot(px - x1 - t * dx, py - y1 - t * dy);
};

/** Points closer than this to a straight line make no visible difference */
const SMOOTH = 1;

/** Ramer-Douglas-Peucker on a flat x, y list. A loop, because a long line would be too deep to recurse. */
function simplify(points: number[]): number[] {
  const last = points.length / 2 - 1;
  if (last < 2) return points;
  const keep = new Set([0, last]);
  const todo: [number, number][] = [[0, last]];
  while (todo.length > 0) {
    const [from, to] = todo.pop()!;
    let [far, at] = [SMOOTH, -1];
    for (let i = from + 1; i < to; i++) {
      const d = distanceToLine(points[i * 2], points[i * 2 + 1], points[from * 2], points[from * 2 + 1], points[to * 2], points[to * 2 + 1]);
      if (d > far) [far, at] = [d, i];
    }
    if (at === -1) continue;
    keep.add(at);
    todo.push([from, at], [at, to]);
  }
  return points.filter((_, i) => keep.has(Math.floor(i / 2)));
}

/** From a flat list of x, y, x, y… */
export function penMark(points: number[], style: Style): PenMark {
  const kept = simplify(points).map(Math.round);
  const pairs: string[] = [];
  for (let i = 0; i < kept.length; i += 2) pairs.push(`${kept[i]},${kept[i + 1]}`);
  return { id: makeId("m"), kind: "pen", ...style, points: pairs.join(" ") };
}

const readPoints = new WeakMap<PenMark, number[]>();
export function pointsOf(mark: PenMark): number[] {
  let points = readPoints.get(mark);
  if (!points) {
    points = mark.points.split(/[ ,]/).map(Number);
    readPoints.set(mark, points);
  }
  return points;
}

/** Nothing when it would be too small to see. */
export function shapeMark(kind: ShapeKind, from: Point, to: Point, style: Style): ShapeMark | null {
  const [x1, y1, x2, y2] = [...from, ...to].map(snap);
  const flat = kind === "line" || kind === "arrow" ? x1 === x2 && y1 === y2 : x1 === x2 || y1 === y2;
  return flat ? null : { id: makeId("m"), kind, ...style, x1, y1, x2, y2 };
}

interface Part {
  label: string;
  /** Drawn around 0,0 */
  path: string;
  /** left, top, right, bottom */
  box: [number, number, number, number];
  /** Where wires connect */
  ends: Point[];
}
const CIRCLE = "M-72 0a72 72 0 1 0 144 0a72 72 0 1 0-144 0M-180 0H-72M72 0H180";
const DIODE = "M-180 0H-45M45 0H180M-45-48L45 0-45 48ZM45-48V48";
const TRANSISTOR = "M-120 0H-30M-30-66V66M-30-30L60-84V-180M-30 30L60 84V180";
const IN_LINE: Point[] = [[-180, 0], [180, 0]];
const GATE: Point[] = [[-180, -60], [-180, 60], [180, 0]];
const TRANSISTOR_ENDS: Point[] = [[-120, 0], [60, -180], [60, 180]];

export const PARTS: Record<PartKind, Part> = {
  resistor: { label: "Resistor", path: "M-180 0H-90l15-36 30 72 30-72 30 72 30-72 30 72 15-36H180", box: [-180, -36, 180, 36], ends: IN_LINE },
  capacitor: { label: "Capacitor", path: "M-180 0H-18M18 0H180M-18-60V60M18-60V60", box: [-180, -60, 180, 60], ends: IN_LINE },
  inductor: {
    label: "Inductor",
    path: "M-180 0H-96a24 24 0 0 1 48 0a24 24 0 0 1 48 0a24 24 0 0 1 48 0a24 24 0 0 1 48 0H180",
    box: [-180, -36, 180, 24],
    ends: IN_LINE,
  },
  battery: { label: "Battery", path: "M-180 0H-15M15 0H180M-15-66V66M15-33V33M-63-48h30m-15-15v30", box: [-180, -66, 180, 66], ends: IN_LINE },
  voltage: { label: "Voltage", path: `${CIRCLE}M-51 0h30m-15-15v30M21 0h30`, box: [-180, -72, 180, 72], ends: IN_LINE },
  current: { label: "Current", path: `${CIRCLE}M-42 0H42M18-24L42 0 18 24`, box: [-180, -72, 180, 72], ends: IN_LINE },
  ac: { label: "AC source", path: `${CIRCLE}M-42 0c14-44 28-44 42 0s28 44 42 0`, box: [-180, -72, 180, 72], ends: IN_LINE },
  ground: { label: "Ground", path: "M0 0V60M-60 60H60M-38 84H38M-16 108H16", box: [-60, 0, 60, 108], ends: [[0, 0]] },
  switch: {
    label: "Switch",
    path: "M-180 0H-78M78 0H180M-78 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0M60 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0M-62-6L60-66",
    box: [-180, -66, 180, 24],
    ends: IN_LINE,
  },
  diode: { label: "Diode", path: DIODE, box: [-180, -48, 180, 48], ends: IN_LINE },
  led: { label: "LED", path: `${DIODE}M-6-60l36-42M9-102h21v21M36-48l36-42M51-90h21v21`, box: [-180, -102, 180, 48], ends: IN_LINE },
  lamp: { label: "Lamp", path: `${CIRCLE}M-51-51L51 51M51-51L-51 51`, box: [-180, -72, 180, 72], ends: IN_LINE },
  npn: { label: "NPN", path: `${TRANSISTOR}M16 76L50 78 32 49`, box: [-120, -180, 60, 180], ends: TRANSISTOR_ENDS },
  pnp: { label: "PNP", path: `${TRANSISTOR}M0 66L-18 37 16 39`, box: [-120, -180, 60, 180], ends: TRANSISTOR_ENDS },
  opamp: {
    label: "Op-amp",
    path: "M-120-132L120 0-120 132ZM-180-60H-120M-180 60H-120M120 0H180M-102-60h30M-102 60h30m-15-15v30",
    box: [-180, -132, 180, 132],
    ends: GATE,
  },
  and: { label: "AND", path: "M-90-90H0a90 90 0 0 1 0 180H-90ZM-180-60H-90M-180 60H-90M90 0H180", box: [-180, -90, 180, 90], ends: GATE },
  or: {
    label: "OR",
    path: "M-90-90H-30Q60-84 96 0Q60 84-30 90H-90Q-42 0-90-90ZM-180-60H-77M-180 60H-77M96 0H180",
    box: [-180, -90, 180, 90],
    ends: GATE,
  },
  not: {
    label: "NOT",
    path: "M-90-72L60 0-90 72ZM60 0a15 15 0 1 0 30 0a15 15 0 1 0-30 0M-180 0H-90M90 0H180",
    box: [-180, -72, 180, 72],
    ends: IN_LINE,
  },
};
export const PART_KINDS = Object.keys(PARTS) as PartKind[];

export const placePart = (part: PartKind, [x, y]: Point, style: Style): PartMark => ({
  id: makeId("m"),
  kind: "part",
  part,
  ...style,
  x: snap(x),
  y: snap(y),
  turn: 0,
});

export const turned = (mark: PartMark): PartMark => ({ ...mark, turn: ((mark.turn + 1) % 4) as PartMark["turn"] });

export function boundsOf(mark: Mark): Box {
  if (mark.kind === "pen") {
    const points = pointsOf(mark);
    let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < points.length; i += 2) {
      left = Math.min(left, points[i]);
      right = Math.max(right, points[i]);
      top = Math.min(top, points[i + 1]);
      bottom = Math.max(bottom, points[i + 1]);
    }
    return { x: left, y: top, width: right - left, height: bottom - top };
  }
  if (mark.kind === "part") {
    let [left, top, right, bottom] = PARTS[mark.part].box;
    for (let i = 0; i < mark.turn; i++) [left, top, right, bottom] = [-bottom, left, -top, right];
    return { x: mark.x + left, y: mark.y + top, width: right - left, height: bottom - top };
  }
  const { x1, y1, x2, y2 } = mark;
  return { x: Math.min(x1, x2), y: Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1) };
}

/** Whether a touch at this point, this wide, is on what was drawn. */
export function hits(mark: Mark, x: number, y: number, radius: number): boolean {
  const reach = radius + mark.size / 2;
  const box = boundsOf(mark);
  if (x < box.x - reach || x > box.x + box.width + reach || y < box.y - reach || y > box.y + box.height + reach) return false;
  if (mark.kind === "part") return true;
  if (mark.kind === "pen") {
    const p = pointsOf(mark);
    if (p.length === 2) return true;
    for (let i = 0; i + 3 < p.length; i += 2) {
      if (distanceToLine(x, y, p[i], p[i + 1], p[i + 2], p[i + 3]) <= reach) return true;
    }
    return false;
  }
  if (mark.kind === "circle") {
    const [rx, ry] = [box.width / 2, box.height / 2];
    const [dx, dy] = [x - box.x - rx, y - box.y - ry];
    const away = Math.hypot(dx / rx, dy / ry);
    // How far along this direction the edge is
    return away === 0 ? false : Math.abs(Math.hypot(dx, dy) * (1 - 1 / away)) <= reach;
  }
  if (mark.kind === "box") {
    const inside = x > box.x + reach && x < box.x + box.width - reach && y > box.y + reach && y < box.y + box.height - reach;
    return !inside;
  }
  return distanceToLine(x, y, mark.x1, mark.y1, mark.x2, mark.y2) <= reach;
}

export function movedBy(mark: Mark, dx: number, dy: number): Mark {
  if (mark.kind === "pen") {
    const by = [Math.round(dx), Math.round(dy)];
    return { ...mark, points: mark.points.split(" ").map((p) => p.split(",").map((n, i) => Number(n) + by[i]).join(",")).join(" ") };
  }
  if (mark.kind === "part") return { ...mark, x: mark.x + dx, y: mark.y + dy };
  return { ...mark, x1: mark.x1 + dx, y1: mark.y1 + dy, x2: mark.x2 + dx, y2: mark.y2 + dy };
}

/** Grows by half a page as soon as the bottom comes near. */
export function pageHeight(marks: Mark[]): number {
  const bottom = marks.reduce((low, mark) => {
    const box = boundsOf(mark);
    return Math.max(low, box.y + box.height);
  }, 0);
  const extra = Math.max(0, Math.ceil((bottom + 600 - PAGE_HEIGHT) / (PAGE_HEIGHT / 2)));
  return PAGE_HEIGHT + (extra * PAGE_HEIGHT) / 2;
}

/** What one action changed: added (only `after`), removed (only `before`) or changed (both). */
export type Step = { before?: Mark; after?: Mark; /** Where it was, to put it back there */ index?: number }[];

/** Only touches the marks in the step, so what came in from another device stays. */
export function withSteps(marks: Mark[], step: Step): Mark[] {
  const removed = new Set(step.flatMap((s) => (s.before && !s.after ? s.before.id : [])));
  const changed = new Map(step.flatMap((s) => (s.before && s.after ? [[s.after.id, s.after] as const] : [])));
  const next = marks.filter((m) => !removed.has(m.id)).map((m) => changed.get(m.id) ?? m);
  const added = step.filter((s) => s.after && !s.before).sort((a, b) => (a.index ?? Infinity) - (b.index ?? Infinity) || 0);
  for (const { after, index } of added) {
    if (!next.some((m) => m.id === after!.id)) next.splice(index ?? next.length, 0, after!);
  }
  return next;
}

export const undo = (marks: Mark[], step: Step) =>
  withSteps(marks, step.map(({ before, after, index }) => ({ before: after, after: before, index })));
export const redo = withSteps;
