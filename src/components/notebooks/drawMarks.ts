import { boundsOf, GRID, PAGE_WIDTH, PARTS, pointsOf, type Box } from "@/lib/sketch";
import type { InkColor, Mark } from "@/types/notebooks";

/** On light and on dark paper */
export const INK: Record<InkColor, [light: string, dark: string]> = {
  ink: ["#1f1f24", "#ecebe8"],
  red: ["#d0342c", "#ff7b72"],
  orange: ["#b85c00", "#f5a356"],
  green: ["#1a7f4b", "#5fd08f"],
  blue: ["#2563c9", "#79aefb"],
};
const LABEL_SIZE = 72;

/** How a sketch sits on the screen: a point is at `page * scale + x` */
export interface View {
  scale: number;
  x: number;
  y: number;
}

const drawn = new WeakMap<Mark, { path: Path2D; box: Box }>();
function shapeOf(mark: Mark) {
  let found = drawn.get(mark);
  if (found) return found;
  const path = new Path2D(mark.kind === "part" ? PARTS[mark.part].path : undefined);
  if (mark.kind === "pen") {
    const p = pointsOf(mark);
    path.moveTo(p[0], p[1]);
    // A line without any length isn't drawn
    if (p.length === 2) path.lineTo(p[0] + 0.1, p[1]);
    for (let i = 2; i < p.length; i += 2) path.lineTo(p[i], p[i + 1]);
  } else if (mark.kind === "box") {
    path.rect(mark.x1, mark.y1, mark.x2 - mark.x1, mark.y2 - mark.y1);
  } else if (mark.kind === "circle") {
    const [rx, ry] = [Math.abs(mark.x2 - mark.x1) / 2, Math.abs(mark.y2 - mark.y1) / 2];
    path.ellipse((mark.x1 + mark.x2) / 2, (mark.y1 + mark.y2) / 2, rx, ry, 0, 0, Math.PI * 2);
  } else if (mark.kind !== "part") {
    path.moveTo(mark.x1, mark.y1);
    path.lineTo(mark.x2, mark.y2);
    if (mark.kind === "arrow") {
      const angle = Math.atan2(mark.y2 - mark.y1, mark.x2 - mark.x1);
      for (const side of [-1, 1]) {
        path.moveTo(mark.x2, mark.y2);
        path.lineTo(mark.x2 - 50 * Math.cos(angle + side * 0.45), mark.y2 - 50 * Math.sin(angle + side * 0.45));
      }
    }
  }
  found = { path, box: boundsOf(mark) };
  drawn.set(mark, found);
  return found;
}

/** Draws marks in page units; the canvas is already scaled. */
export function drawMarks(ctx: CanvasRenderingContext2D, marks: Mark[], dark: boolean, seen?: Box): void {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const mark of marks) {
    const { path, box } = shapeOf(mark);
    if (seen) {
      // Room for the thickness of the line and for a label
      const near = LABEL_SIZE * 8;
      if (box.x > seen.x + seen.width + near || box.x + box.width < seen.x - near) continue;
      if (box.y > seen.y + seen.height + near || box.y + box.height < seen.y - near) continue;
    }
    ctx.strokeStyle = ctx.fillStyle = INK[mark.color][dark ? 1 : 0];
    ctx.lineWidth = mark.size;
    if (mark.kind !== "part") {
      ctx.stroke(path);
      continue;
    }
    ctx.save();
    ctx.translate(mark.x, mark.y);
    ctx.rotate((mark.turn * Math.PI) / 2);
    ctx.stroke(path);
    ctx.restore();
    if (!mark.label) continue;
    ctx.font = `500 ${LABEL_SIZE}px "Geist Variable", system-ui, sans-serif`;
    if (mark.turn % 2 === 0) {
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(mark.label, box.x + box.width / 2, box.y + box.height + 18);
    } else {
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(mark.label, box.x + box.width + 24, box.y + box.height / 2);
    }
  }
}

/** Sizes a canvas for sharp lines and sets it up so drawing is in page units. */
export function prepare(canvas: HTMLCanvasElement, width: number, height: number, view: View): CanvasRenderingContext2D {
  // More than 2 costs a phone a lot and can't be seen
  const density = Math.min(2, window.devicePixelRatio || 1);
  const [w, h] = [Math.round(width * density), Math.round(height * density)];
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const scale = view.scale * density;
  ctx.setTransform(scale, 0, 0, scale, view.x * density, view.y * density);
  return ctx;
}

export const isDark = () => document.documentElement.classList.contains("dark");
export function onThemeChange(listener: () => void): () => void {
  const observer = new MutationObserver(listener);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-surface"] });
  return () => observer.disconnect();
}

/** The sheet with its squares. */
export function drawPaper(ctx: CanvasRenderingContext2D, height: number, scale: number): void {
  const colors = getComputedStyle(document.documentElement);
  ctx.fillStyle = colors.getPropertyValue("--bg-card");
  ctx.fillRect(0, 0, PAGE_WIDTH, height);
  ctx.beginPath();
  const step = GRID * 2;
  for (let x = step; x < PAGE_WIDTH; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = step; y < height; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(PAGE_WIDTH, y);
  }
  ctx.strokeStyle = `rgb(${colors.getPropertyValue("--line-rgb")} / 0.09)`;
  ctx.lineWidth = 1 / scale;
  ctx.stroke();
}
