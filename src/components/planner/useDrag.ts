import { useEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import { DAY, lengthOf, SNAP } from "@/lib/dayPlan";
import type { WorkspaceItem } from "@/types/records";

export const PX_PER_MINUTE = 64 / 60;
/** How long a finger rests on a task before it's picked up, so scrolling still works */
const HOLD_MS = 260;
const EDGE = 44;

export interface Drag {
  kind: "move" | "resize";
  item: WorkspaceItem;
  /** The day under the pointer, null outside the timeline */
  date: string | null;
  start: number;
  minutes: number;
  x: number;
  y: number;
}

export type BeginDrag = (
  e: PointerEvent<HTMLElement>,
  item: WorkspaceItem,
  from?: { kind: "move" | "resize"; start: number },
) => void;

/** Selected text would be dragged instead of the task */
const prevent = (e: Event) => e.preventDefault();
const snap = (minutes: number) => Math.round(minutes / SNAP) * SNAP;

/**
 * Dragging tasks over the timeline with a mouse, pen or finger. Days are the elements in
 * `scroller` with `data-day`, and `data-from` for the minute at their top.
 */
export function useDrag(
  scroller: RefObject<HTMLElement | null>,
  onDrop: (drag: Drag & { date: string }) => void,
) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const active = useRef(false);
  const justDragged = useRef(false);
  const drop = useRef(onDrop);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => {
    drop.current = onDrop;
  });

  useEffect(() => {
    // Safari only lets a listener that was there before the touch keep the page from scrolling
    const hold = (e: TouchEvent) => {
      if (active.current && e.cancelable) e.preventDefault();
    };
    window.addEventListener("touchmove", hold, { passive: false });
    return () => {
      window.removeEventListener("touchmove", hold);
      stop.current?.();
    };
  }, []);

  const begin: BeginDrag = (e, item, from) => {
    if (e.button !== 0 || !e.isPrimary || stop.current) return;
    const kind = from?.kind ?? "move";
    const touch = e.pointerType === "touch";
    const origin = { x: e.clientX, y: e.clientY };
    const length = lengthOf(item);
    const grabbed = from ? (e.clientY - e.currentTarget.getBoundingClientRect().top) / PX_PER_MINUTE : 10;
    let pointer = origin;
    let current: Drag | null = null;
    let frame = 0;

    const follow = () => {
      const box = scroller.current?.getBoundingClientRect();
      const inside = box && pointer.y >= box.top && pointer.y <= box.bottom;
      const columns = [...(scroller.current?.querySelectorAll<HTMLElement>("[data-day]") ?? [])];
      const column = inside
        ? columns.find((c) => {
            const r = c.getBoundingClientRect();
            return pointer.x >= r.left && pointer.x < r.right;
          })
        : undefined;
      const at = (c: HTMLElement) => Number(c.dataset.from) + (pointer.y - c.getBoundingClientRect().top) / PX_PER_MINUTE;
      const base = { kind, item, x: pointer.x, y: pointer.y };
      if (kind === "resize" && from) {
        const own = current?.date ? columns.find((c) => c.dataset.day === current!.date) : column;
        const end = own ? at(own) : from.start + length;
        const minutes = Math.min(DAY - from.start, Math.max(SNAP, snap(end - from.start)));
        current = { ...base, date: own?.dataset.day ?? null, start: from.start, minutes };
      } else {
        const start = column ? Math.min(DAY - SNAP, Math.max(0, snap(at(column) - grabbed))) : 0;
        current = { ...base, date: column?.dataset.day ?? null, start, minutes: length };
      }
      setDrag(current);
    };
    const scrollAtEdge = () => {
      const el = scroller.current;
      if (el) {
        const { top, bottom } = el.getBoundingClientRect();
        const before = el.scrollTop;
        if (pointer.y > top && pointer.y < top + EDGE) el.scrollTop -= 7;
        else if (pointer.y < bottom && pointer.y > bottom - EDGE) el.scrollTop += 7;
        if (el.scrollTop !== before) follow();
      }
      frame = requestAnimationFrame(scrollAtEdge);
    };
    const pickUp = () => {
      if (active.current) return;
      active.current = true;
      if (touch) navigator.vibrate?.(8);
      follow();
      frame = requestAnimationFrame(scrollAtEdge);
    };
    const timer = touch && kind === "move" ? window.setTimeout(pickUp, HOLD_MS) : 0;

    const move = (event: globalThis.PointerEvent) => {
      if (event.pointerId !== e.pointerId) return;
      pointer = { x: event.clientX, y: event.clientY };
      if (active.current) return follow();
      const far = Math.hypot(pointer.x - origin.x, pointer.y - origin.y);
      // A finger that moves right away is scrolling
      if (timer) {
        if (far > 8) end();
      } else if (far > 4) pickUp();
    };
    const end = () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", end);
      window.removeEventListener("keydown", escape);
      window.removeEventListener("selectstart", prevent);
      window.removeEventListener("dragstart", prevent);
      if (active.current) {
        justDragged.current = true;
        window.setTimeout(() => (justDragged.current = false), 80);
      }
      active.current = false;
      stop.current = null;
      setDrag(null);
    };
    const up = (event: globalThis.PointerEvent) => {
      if (event.pointerId !== e.pointerId) return;
      const last = active.current ? current : null;
      end();
      if (last?.date) drop.current({ ...last, date: last.date });
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") end();
    };
    stop.current = end;
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", end);
    window.addEventListener("keydown", escape);
    window.addEventListener("selectstart", prevent);
    window.addEventListener("dragstart", prevent);
  };

  return {
    drag,
    begin,
    /** Letting go of a task is no click on it */
    wasDragged: () => justDragged.current,
  };
}
