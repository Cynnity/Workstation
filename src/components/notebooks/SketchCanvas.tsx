import { useEffect, useLayoutEffect, useRef, type PointerEvent, type Ref } from "react";
import {
  boundsOf,
  hits,
  movedBy,
  PAGE_WIDTH,
  pageHeight,
  penMark,
  placePart,
  shapeMark,
  snap,
  type Point,
  type Step,
} from "@/lib/sketch";
import type { InkColor, Mark, PartKind, ShapeKind } from "@/types/notebooks";
import { drawMarks, drawPaper, INK, isDark, onThemeChange, prepare, type View } from "./drawMarks";

export type Tool = "pen" | "eraser" | "shape" | "part" | "move";
/** Half the width of a fingertip, in pixels on screen */
const TOUCH = 12;
const WIDEST = 1000;
const MAX_ZOOM = 10;

type Gesture =
  | { kind: "draw"; points: number[] }
  | { kind: "erase"; gone: Set<Mark> }
  | { kind: "shape"; from: Point; to: Point }
  | { kind: "place"; at: Point }
  | { kind: "move"; mark: Mark; from: Point; by: Point }
  | { kind: "pan"; center: Point; spread: number };

export interface SketchHandle {
  zoom: (by: number) => void;
}

/**
 * The sheet you draw on. One finger draws and two move the sheet. Once an Apple
 * Pencil was used, a single finger only moves it, so a resting hand draws nothing.
 */
export function SketchCanvas({
  marks,
  tool,
  color,
  size,
  shape,
  part,
  selected,
  onSelect,
  onStep,
  handle,
}: {
  marks: Mark[];
  tool: Tool;
  color: InkColor;
  size: number;
  shape: ShapeKind;
  part: PartKind;
  selected: string | null;
  onSelect: (id: string | null) => void;
  onStep: (step: Step) => void;
  handle: Ref<SketchHandle>;
}) {
  const box = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLCanvasElement>(null);
  const top = useRef<HTMLCanvasElement>(null);
  const view = useRef<View | null>(null);
  const area = useRef({ width: 0, height: 0 });
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture | null>(null);
  const penId = useRef<number | null>(null);
  const penUsed = useRef(false);
  const frame = useRef(0);
  const sheetStale = useRef(true);
  const now = useRef({ marks, tool, color, size, shape, part, selected, onSelect, onStep });
  const style = { color, size };

  const fit = () => Math.min(area.current.width, WIDEST) / PAGE_WIDTH;
  /** At least as tall as the screen */
  const sheetHeight = () => Math.max(pageHeight(now.current.marks), area.current.height / fit());
  /** Keeps the sheet on screen, and in the middle when there's room around it */
  function place(next: View) {
    const scale = Math.max(fit(), Math.min(fit() * MAX_ZOOM, next.scale));
    const { width, height } = area.current;
    const [w, h] = [PAGE_WIDTH * scale, sheetHeight() * scale];
    view.current = {
      scale,
      x: w <= width ? (width - w) / 2 : Math.min(0, Math.max(width - w, next.x)),
      y: Math.min(0, Math.max(height - h, next.y)),
    };
    redraw(true);
  }
  function zoomAt(x: number, y: number, by: number) {
    const old = view.current;
    if (!old) return;
    const scale = Math.max(fit(), Math.min(fit() * MAX_ZOOM, old.scale * by));
    place({ scale, x: x - ((x - old.x) * scale) / old.scale, y: y - ((y - old.y) * scale) / old.scale });
  }

  function redraw(everything: boolean) {
    sheetStale.current ||= everything;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(draw);
  }
  function draw() {
    const { width, height } = area.current;
    const v = view.current;
    if (!v || !sheet.current || !top.current || width === 0) return;
    const { marks: all, selected: chosen, ...look } = now.current;
    const dark = isDark();
    const g = gesture.current;
    const hidden = new Set<Mark>(g?.kind === "erase" ? g.gone : g?.kind === "move" ? [g.mark] : []);
    if (sheetStale.current) {
      sheetStale.current = false;
      const ctx = prepare(sheet.current, width, height, v);
      drawPaper(ctx, sheetHeight(), v.scale);
      const seen = { x: -v.x / v.scale, y: -v.y / v.scale, width: width / v.scale, height: height / v.scale };
      drawMarks(ctx, all.filter((m) => !hidden.has(m)), dark, seen);
    }
    const ctx = prepare(top.current, width, height, v);
    if (g?.kind === "draw") {
      ctx.lineCap = ctx.lineJoin = "round";
      ctx.strokeStyle = INK[look.color][dark ? 1 : 0];
      ctx.lineWidth = look.size;
      ctx.beginPath();
      ctx.moveTo(g.points[0], g.points[1]);
      ctx.lineTo(g.points[0] + 0.1, g.points[1]);
      for (let i = 2; i < g.points.length; i += 2) ctx.lineTo(g.points[i], g.points[i + 1]);
      ctx.stroke();
    }
    if (g?.kind === "shape") {
      const preview = shapeMark(look.shape, g.from, g.to, look);
      if (preview) drawMarks(ctx, [preview], dark);
    }
    if (g?.kind === "place") drawMarks(ctx, [placePart(look.part, g.at, look)], dark);
    const moving = g?.kind === "move" ? movedBy(g.mark, ...g.by) : null;
    if (moving) drawMarks(ctx, [moving], dark);
    const marked = moving ?? all.find((m) => m.id === chosen);
    if (marked) {
      const b = boundsOf(marked);
      const pad = 10 / v.scale;
      ctx.strokeStyle = getComputedStyle(top.current).getPropertyValue("--ws-accent");
      ctx.lineWidth = 1.5 / v.scale;
      ctx.setLineDash([6 / v.scale, 5 / v.scale]);
      ctx.strokeRect(b.x - pad, b.y - pad, b.width + 2 * pad, b.height + 2 * pad);
      ctx.setLineDash([]);
    }
  }

  useLayoutEffect(() => {
    now.current = { marks, tool, color, size, shape, part, selected, onSelect, onStep };
    redraw(true);
  });

  // The size of the screen, its colors and the trackpad don't come through React
  useEffect(() => {
    const element = box.current!;
    const measure = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width === 0) return;
      const before = view.current && { ...view.current, zoomed: view.current.scale / fit() };
      area.current = { width, height };
      const scale = fit() * (before?.zoomed ?? 1);
      place(before ? { scale, x: (before.x * scale) / before.scale, y: (before.y * scale) / before.scale } : { scale, x: 0, y: 0 });
    });
    measure.observe(element);
    const stopTheme = onThemeChange(() => redraw(true));
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const old = view.current;
      if (!old) return;
      const at = element.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) zoomAt(e.clientX - at.left, e.clientY - at.top, Math.exp(-e.deltaY / 200));
      else place({ ...old, x: old.x - (e.shiftKey ? e.deltaY : e.deltaX), y: old.y - (e.shiftKey ? 0 : e.deltaY) });
    };
    // Not passive, or the page would zoom as well
    element.addEventListener("wheel", onWheel, { passive: false });
    void document.fonts?.ready.then(() => redraw(true));
    return () => {
      measure.disconnect();
      stopTheme();
      element.removeEventListener("wheel", onWheel);
      cancelAnimationFrame(frame.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- they only read refs
  }, []);

  useEffect(() => {
    const api: SketchHandle = { zoom: (by) => zoomAt(area.current.width / 2, area.current.height / 2, by) };
    if (typeof handle === "function") handle(api);
    else if (handle) handle.current = api;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- it only reads refs
  }, [handle]);

  const onScreen = (e: { clientX: number; clientY: number }): Point => {
    const at = box.current!.getBoundingClientRect();
    return [e.clientX - at.left, e.clientY - at.top];
  };
  const onPage = (e: { clientX: number; clientY: number }): Point => {
    const [x, y] = onScreen(e);
    const v = view.current!;
    return [(x - v.x) / v.scale, (y - v.y) / v.scale];
  };
  const inside = ([x, y]: Point): Point => [Math.max(0, Math.min(PAGE_WIDTH, x)), Math.max(0, y)];
  const startPan = (): Gesture => ({ kind: "pan", ...fingers() });
  function fingers() {
    const all = [...pointers.current.values()];
    const center: Point = [0, 1].map((i) => all.reduce((sum, p) => sum + p[i], 0) / all.length) as Point;
    return { center, spread: all.length > 1 ? Math.hypot(all[0][0] - all[1][0], all[0][1] - all[1][1]) : 0 };
  }

  const erase = (g: Extract<Gesture, { kind: "erase" }>, [x, y]: Point) => {
    const radius = TOUCH / view.current!.scale;
    for (const mark of now.current.marks) if (!g.gone.has(mark) && hits(mark, x, y, radius)) g.gone.add(mark);
  };

  function onPointerDown(e: PointerEvent) {
    if (!view.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    if (e.pointerType === "pen") {
      penUsed.current = true;
      penId.current = e.pointerId;
      // The hand that was already resting on the screen
      pointers.current.clear();
    } else if (penId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, onScreen(e));

    const point = inside(onPage(e));
    if (pointers.current.size > 1 || (e.pointerType === "touch" && penUsed.current)) gesture.current = startPan();
    else if (tool === "pen") gesture.current = { kind: "draw", points: [...point] };
    else if (tool === "shape") gesture.current = { kind: "shape", from: point, to: point };
    else if (tool === "part") gesture.current = { kind: "place", at: point };
    else if (tool === "eraser") {
      gesture.current = { kind: "erase", gone: new Set() };
      erase(gesture.current, point);
    } else {
      const mark = [...marks].reverse().find((m) => hits(m, ...point, TOUCH / view.current!.scale));
      onSelect(mark?.id ?? null);
      gesture.current = mark ? { kind: "move", mark, from: point, by: [0, 0] } : startPan();
    }
    redraw(true);
  }

  function onPointerMove(e: PointerEvent) {
    const g = gesture.current;
    if (!g || !pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, onScreen(e));
    if (g.kind === "pan") {
      const { center, spread } = fingers();
      const old = view.current!;
      const by = g.spread > 0 && spread > 0 ? spread / g.spread : 1;
      const scale = Math.max(fit(), Math.min(fit() * MAX_ZOOM, old.scale * by));
      place({
        scale,
        x: center[0] - ((g.center[0] - old.x) * scale) / old.scale,
        y: center[1] - ((g.center[1] - old.y) * scale) / old.scale,
      });
      gesture.current = { kind: "pan", center, spread };
      return;
    }
    const point = inside(onPage(e));
    if (g.kind === "draw") {
      const between = e.nativeEvent.getCoalescedEvents?.() ?? [];
      for (const moved of between.length > 0 ? between : [e]) g.points.push(...inside(onPage(moved)));
    } else if (g.kind === "erase") {
      const before = g.gone.size;
      erase(g, point);
      if (g.gone.size > before) redraw(true);
    } else if (g.kind === "shape") g.to = point;
    else if (g.kind === "place") g.at = point;
    else {
      const by: Point = [point[0] - g.from[0], point[1] - g.from[1]];
      g.by = g.mark.kind === "pen" ? by : [snap(by[0]), snap(by[1])];
    }
    redraw(false);
  }

  function onPointerEnd(e: PointerEvent) {
    if (!pointers.current.delete(e.pointerId)) return;
    if (penId.current === e.pointerId) penId.current = null;
    const g = gesture.current;
    // The finger that's left goes on moving the sheet
    gesture.current = g?.kind === "pan" && pointers.current.size > 0 ? startPan() : null;
    redraw(true);
    if (!g || e.type === "pointercancel") return;
    if (g.kind === "draw") onStep([{ after: penMark(g.points, style) }]);
    if (g.kind === "erase" && g.gone.size > 0) {
      onStep(marks.flatMap((mark, index) => (g.gone.has(mark) ? [{ before: mark, index }] : [])));
    }
    if (g.kind === "shape") {
      const mark = shapeMark(shape, g.from, g.to, style);
      if (mark) onStep([{ after: mark }]);
    }
    if (g.kind === "place") {
      const mark = placePart(part, g.at, style);
      onStep([{ after: mark }]);
      onSelect(mark.id);
    }
    if (g.kind === "move" && (Math.abs(g.by[0]) >= 1 || Math.abs(g.by[1]) >= 1)) {
      onStep([{ before: g.mark, after: movedBy(g.mark, ...g.by) }]);
    }
  }

  return (
    <div
      ref={box}
      role="img"
      aria-label={marks.length === 0 ? "Empty sketch" : `Sketch with ${marks.length} ${marks.length === 1 ? "mark" : "marks"}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      className={`relative h-full w-full touch-none overflow-hidden bg-canvas select-none [-webkit-touch-callout:none] ${tool === "move" ? "cursor-grab" : "cursor-crosshair"}`}
    >
      <canvas ref={sheet} aria-hidden className="absolute inset-0 h-full w-full" />
      <canvas ref={top} aria-hidden className="absolute inset-0 h-full w-full" />
    </div>
  );
}
