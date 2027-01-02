import { useEffect, useRef, useState, type MouseEvent } from "react";
import { StickyNote } from "lucide-react";
import { TextLayer, type PDFDocumentProxy } from "@/lib/pdfEngine";
import { highlightAt, readArea } from "@/lib/pdfNotes";
import type { Highlight, HighlightColor } from "@/types/notebooks";

/** On the white paper of a PDF, in any theme */
export const MARKER: Record<HighlightColor, string> = { yellow: "#ffe45c", green: "#a6ec9c", blue: "#a5d4ff", pink: "#ffb8dc" };
/** More pixels than this at once can close the app on a phone */
const MAX_PIXELS = 12_000_000;

/** One page. It's only drawn while it's on screen or close to it. */
export function PdfSheet({
  doc,
  number,
  width,
  shape,
  scroller,
  highlights,
  onOpen,
}: {
  doc: PDFDocumentProxy;
  number: number;
  /** In pixels on screen */
  width: number;
  /** Height divided by width of the first page, until this one is known */
  shape: number;
  scroller: HTMLElement | null;
  highlights: Highlight[];
  onOpen: (highlight: Highlight) => void;
}) {
  const sheet = useRef<HTMLDivElement>(null);
  const picture = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [ownShape, setOwnShape] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const seen = new IntersectionObserver((changes) => setNear(changes[changes.length - 1].isIntersecting), { root: scroller, rootMargin: "100% 0px" });
    seen.observe(sheet.current!);
    return () => seen.disconnect();
  }, [scroller]);

  useEffect(() => {
    const [holder, text] = [picture.current, words.current];
    if (!near || !holder || !text) return;
    let stop = () => {};
    let stopped = false;
    async function draw(holder: HTMLDivElement, text: HTMLDivElement) {
      const page = await doc.getPage(number);
      if (stopped) return;
      const full = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: width / full.width });
      setOwnShape(full.height / full.width);
      const density = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(MAX_PIXELS / (viewport.width * viewport.height)));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width * density);
      canvas.height = Math.round(viewport.height * density);
      canvas.className = "absolute inset-0 h-full w-full";
      const drawing = page.render({ canvas, viewport, transform: [density, 0, 0, density, 0, 0] });
      stop = () => drawing.cancel();
      await drawing.promise;
      if (stopped) return;
      // The blurry one stays until the sharp one is ready
      holder.replaceChildren(canvas);

      text.replaceChildren();
      text.style.setProperty("--total-scale-factor", String(viewport.scale));
      text.style.setProperty("--scale-round-x", "1px");
      text.style.setProperty("--scale-round-y", "1px");
      const layer = new TextLayer({ textContentSource: page.streamTextContent(), container: text, viewport });
      stop = () => layer.cancel();
      await layer.render();
      if (stopped) return;
      const end = document.createElement("div");
      end.className = "endOfContent";
      text.append(end);
    }
    draw(holder, text).catch((error: Error) => {
      if (stopped || error.name === "RenderingCancelledException" || error.name === "AbortException") return;
      console.warn(`[pdf] Page ${number} couldn't be drawn:`, error);
      setFailed(true);
    });
    return () => {
      stopped = true;
      stop();
    };
  }, [doc, number, width, near]);

  // Far away pages give back their memory
  useEffect(() => {
    if (near) return;
    picture.current?.querySelector("canvas")?.setAttribute("width", "0");
    picture.current?.replaceChildren();
    words.current?.replaceChildren();
  }, [near]);

  function onClick(e: MouseEvent) {
    if (!getSelection()?.isCollapsed) return;
    const box = sheet.current!.getBoundingClientRect();
    const found = highlightAt(highlights, number, (e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height);
    if (found) onOpen(found);
  }

  const pageNotes = highlights.filter((h) => !h.area);
  return (
    <div
      ref={sheet}
      data-page={number}
      role="group"
      aria-label={`Page ${number}`}
      onClick={onClick}
      className="relative mx-auto overflow-hidden bg-white shadow-[0_1px_8px_rgb(0_0_0/0.25)]"
      style={{ width, height: width * (ownShape ?? shape) }}
    >
      <div ref={picture} aria-hidden />
      {highlights.map(
        (h) =>
          h.area &&
          readArea(h.area).map((r, i) => (
            <span
              key={`${h.id}-${i}`}
              aria-hidden
              data-highlight={h.id}
              className={`pointer-events-none absolute z-1 rounded-[2px] mix-blend-multiply ${h.note ? "border-b-2 border-black/50" : ""}`}
              style={{ left: `${r.left}%`, top: `${r.top}%`, width: `${r.width}%`, height: `${r.height}%`, backgroundColor: MARKER[h.color] }}
            />
          )),
      )}
      <div
        ref={words}
        className="textLayer"
        onPointerDown={(e) => e.currentTarget.classList.add("selecting")}
        onPointerUp={(e) => e.currentTarget.classList.remove("selecting")}
        onPointerCancel={(e) => e.currentTarget.classList.remove("selecting")}
      />
      {failed && <p className="absolute inset-x-4 top-1/3 text-center text-[13px] text-neutral-600">This page can’t be shown.</p>}
      {pageNotes.length > 0 && (
        <div className="absolute top-2 right-2 z-3 flex flex-col gap-1">
          {pageNotes.map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpen(h);
              }}
              aria-label={`Note on page ${number}: ${h.note}`}
              className="flex h-10 w-10 items-center justify-center rounded-full text-neutral-900 shadow-md"
              style={{ backgroundColor: MARKER[h.color] }}
            >
              <StickyNote className="h-4 w-4" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
