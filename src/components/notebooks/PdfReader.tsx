import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Brain, FileUp, ListTree, StickyNote, ZoomIn, ZoomOut } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { useToast, useUndo } from "@/components/ToastProvider";
import { Button } from "@/components/ui/button";
import type { Flashcards } from "@/hooks/useFlashcards";
import { usePersistedState } from "@/hooks/usePersistedState";
import { getSetting, setSetting } from "@/lib/db";
import { makeId } from "@/lib/id";
import { previewOf } from "@/lib/notebooks";
import { openPdf, type PDFDocumentProxy } from "@/lib/pdfEngine";
import { pdfFiles } from "@/lib/pdfFiles";
import { areaOf, emptyPdfNotes, fingerprint, inOrder, pdfNotesFile, PdfProblem, problemWords, readArea, tidyText, withHighlights } from "@/lib/pdfNotes";
import { removeById } from "@/lib/removeById";
import type { Highlight, HighlightColor, NotebookPage, PdfNotesState } from "@/types/notebooks";
import { DoneButton, FullPage, ToolButton } from "./FullPage";
import { CardFromHighlight, COLORS, HighlightDialog, HighlightList } from "./HighlightDialogs";
import { PdfPicker } from "./PdfPicker";
import { MARKER, PdfSheet } from "./PdfSheet";
import "./pdf.css";

const WIDEST = 900;
const MAX_ZOOM = 5;
const GAP = 12;
const placeKey = (pageId: string) => `pdf.place.${pageId}`;

type Picked = Pick<Highlight, "page" | "area" | "text">[];

/** What is selected in the PDF, one part for every page it's on. */
function readSelection(scroller: HTMLElement | null): Picked {
  const selection = getSelection();
  if (!scroller || !selection || selection.isCollapsed || selection.rangeCount === 0) return [];
  const whole = selection.getRangeAt(0);
  if (!scroller.contains(whole.commonAncestorContainer)) return [];
  return [...scroller.querySelectorAll<HTMLElement>("[data-page]")].flatMap((sheet) => {
    const words = sheet.querySelector(".textLayer");
    if (!words?.firstChild || !whole.intersectsNode(words)) return [];
    const range = whole.cloneRange();
    if (!words.contains(range.startContainer)) range.setStart(words, 0);
    if (!words.contains(range.endContainer)) range.setEnd(words, words.childNodes.length);
    const text = tidyText(range.cloneContents().textContent ? textWithLines(range) : "");
    const area = text && areaOf([...range.getClientRects()], sheet.getBoundingClientRect());
    return area ? [{ page: Number(sheet.dataset.page), area, text }] : [];
  });
}
/** PDF.js puts a <br> at the end of each line */
function textWithLines(range: Range): string {
  const copy = range.cloneContents();
  for (const br of copy.querySelectorAll("br")) br.replaceWith("\n");
  return copy.textContent ?? "";
}

/** A lecture PDF, over the whole screen, with your highlights and notes on it. */
export default function PdfReader({
  page,
  classId,
  className,
  flashcards,
  onChange,
  onClose,
}: {
  page: NotebookPage;
  classId: string;
  className: string;
  flashcards: Flashcards;
  onChange: (patch: { title?: string; excerpt?: string }) => void;
  onClose: () => void;
}) {
  const info = page.pdf!;
  const { state, update } = usePersistedState<PdfNotesState>({
    fileName: pdfNotesFile(page.id),
    createInitial: emptyPdfNotes,
    isValid: (s) => s.version === 1 && Array.isArray(s.highlights),
  });
  const { highlights } = state;
  const undo = useUndo();
  const { show } = useToast();

  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [missing, setMissing] = useState(false);
  const [problem, setProblem] = useState("");
  const [shape, setShape] = useState(1.3);
  const [fit, setFit] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [current, setCurrent] = useState(1);
  const [picked, setPicked] = useState<Picked>([]);
  const unused = useRef<Picked>([]);
  const [dialog, setDialog] = useState<"list" | { highlight: Highlight; isNew?: boolean; card?: boolean } | null>(null);
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  const inner = useRef<HTMLDivElement>(null);
  /** What has to stay where it is on the screen while the size changes */
  const anchor = useRef<{ x: number; y: number; by: number } | null>(null);
  /** What is at the top of the screen: a page, and how far down it */
  const place = useRef<{ page: number; part: number } | null>(null);
  const width = Math.round(fit * zoom);

  const open = useCallback(
    async (contents: ArrayBuffer | null) => {
      setMissing(!contents);
      if (!contents) return;
      const opened = await openPdf(contents);
      const first = (await opened.getPage(1)).getViewport({ scale: 1 });
      setShape(first.height / first.width);
      setProblem("");
      setDoc(opened);
    },
    [],
  );
  useEffect(() => {
    pdfFiles
      .load(info.print)
      .then(open)
      .catch((error) => {
        console.warn("[pdf]", error);
        setProblem(problemWords(error));
      });
  }, [info.print, open]);
  useEffect(() => () => void doc?.loadingTask.destroy(), [doc]);

  async function pickAgain(file: File) {
    const contents = await file.arrayBuffer();
    if ((await fingerprint(contents)) !== info.print) {
      throw new PdfProblem(`That’s a different PDF. Your highlights belong to “${info.name}”, so pick that one.`);
    }
    await pdfFiles.save(info.print, file.name, contents);
    await open(contents);
  }

  useEffect(() => {
    if (!scroller) return;
    const measure = new ResizeObserver(() => setFit(Math.min(WIDEST, scroller.clientWidth)));
    measure.observe(scroller);
    return () => measure.disconnect();
  }, [scroller]);

  const goTo = useCallback(
    (number: number, top = 0) => {
      const sheet = scroller?.querySelector<HTMLElement>(`[data-page="${number}"]`);
      if (sheet) scroller?.scrollTo({ top: sheet.offsetTop + (sheet.offsetHeight * top) / 100 - GAP });
    },
    [scroller],
  );
  // Goes on where you stopped reading on this device
  const ready = Boolean(doc && fit > 0);
  useEffect(() => {
    if (ready) void getSetting(placeKey(page.id), 1).then((number) => number > 1 && goTo(number));
  }, [ready, page.id, goTo]);

  function onScroll() {
    if (!scroller) return;
    const middle = scroller.scrollTop + scroller.clientHeight / 2;
    const sheets = [...scroller.querySelectorAll<HTMLElement>("[data-page]")];
    const now = sheets.find((s) => s.offsetTop + s.offsetHeight + GAP > middle) ?? sheets[sheets.length - 1];
    const top = sheets.find((s) => s.offsetTop + s.offsetHeight > scroller.scrollTop);
    if (top) place.current = { page: Number(top.dataset.page), part: (scroller.scrollTop - top.offsetTop) / top.offsetHeight };
    const number = Number(now?.dataset.page ?? 1);
    if (number === current) return;
    setCurrent(number);
    void setSetting(placeKey(page.id), number);
  }

  const zoomBy = useCallback(
    (by: number, x?: number, y?: number) => {
      if (!scroller) return;
      setZoom((old) => {
        const next = Math.max(1, Math.min(MAX_ZOOM, old * by));
        anchor.current = { x: x ?? scroller.clientWidth / 2, y: y ?? scroller.clientHeight / 2, by: next / old };
        return next;
      });
    },
    [scroller],
  );
  useLayoutEffect(() => {
    const kept = anchor.current;
    anchor.current = null;
    if (!scroller) return;
    if (!kept) {
      // The phone was turned
      const sheet = place.current && scroller.querySelector<HTMLElement>(`[data-page="${place.current.page}"]`);
      if (sheet && place.current) scroller.scrollTo({ top: sheet.offsetTop + place.current.part * sheet.offsetHeight });
      return;
    }
    scroller.scrollTo({
      left: (scroller.scrollLeft + kept.x) * kept.by - kept.x,
      top: (scroller.scrollTop + kept.y) * kept.by - kept.y,
    });
  }, [width, scroller]);

  // Two fingers zoom. Not passive, or the whole app would zoom along.
  useEffect(() => {
    if (!scroller) return;
    let pinch: { spread: number; by: number; x: number; y: number } | null = null;
    const spreadOf = ([a, b]: TouchList) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    const start = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      const box = scroller.getBoundingClientRect();
      const [a, b] = e.touches;
      pinch = { spread: spreadOf(e.touches), by: 1, x: (a.clientX + b.clientX) / 2 - box.left, y: (a.clientY + b.clientY) / 2 - box.top };
    };
    const move = (e: TouchEvent) => {
      if (!pinch || e.touches.length !== 2 || !inner.current) return;
      e.preventDefault();
      pinch.by = spreadOf(e.touches) / pinch.spread;
      inner.current.style.transformOrigin = `${scroller.scrollLeft + pinch.x}px ${scroller.scrollTop + pinch.y}px`;
      inner.current.style.transform = `scale(${pinch.by})`;
    };
    const end = () => {
      if (!pinch) return;
      const { by, x, y } = pinch;
      pinch = null;
      inner.current?.style.removeProperty("transform");
      if (Math.abs(by - 1) > 0.02) zoomBy(by, x, y);
    };
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const box = scroller.getBoundingClientRect();
      zoomBy(Math.exp(-e.deltaY / 200), e.clientX - box.left, e.clientY - box.top);
    };
    scroller.addEventListener("touchstart", start, { passive: true });
    scroller.addEventListener("touchmove", move, { passive: false });
    scroller.addEventListener("touchend", end);
    scroller.addEventListener("touchcancel", end);
    scroller.addEventListener("wheel", wheel, { passive: false });
    return () => {
      scroller.removeEventListener("touchstart", start);
      scroller.removeEventListener("touchmove", move);
      scroller.removeEventListener("touchend", end);
      scroller.removeEventListener("touchcancel", end);
      scroller.removeEventListener("wheel", wheel);
    };
  }, [scroller, zoomBy]);

  useEffect(() => {
    let timer = 0;
    const onSelect = () => {
      window.clearTimeout(timer);
      // Tapping a button can clear the selection before the button hears of it
      timer = window.setTimeout(() => {
        unused.current = readSelection(scroller);
        setPicked(unused.current);
      }, 250);
    };
    document.addEventListener("selectionchange", onSelect);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("selectionchange", onSelect);
    };
  }, [scroller]);

  const change = (next: (list: Highlight[]) => Highlight[]) =>
    update((prev) => {
      const list = next(prev.highlights);
      onChange({ excerpt: previewOf(inOrder(list).map((h) => [h.text, h.note].filter(Boolean).join(" ")).join(" ")) });
      return { ...prev, highlights: list };
    });
  const save = (highlight: Highlight) =>
    change((list) => (list.some((h) => h.id === highlight.id) ? list.map((h) => (h.id === highlight.id ? highlight : h)) : [...list, highlight]));
  /** Without a color, words that were highlighted before keep theirs. */
  function highlightPicked(color?: HighlightColor): Highlight | undefined {
    const made = unused.current.map((p): Highlight => ({ ...p, id: makeId("hl"), color: color ?? "yellow", createdAt: Date.now() }));
    // A second tap comes before the buttons are gone
    unused.current = [];
    if (made.length === 0) return;
    const old = highlights.find((h) => h.page === made[0].page && h.area === made[0].area);
    if (color || !old) change((list) => withHighlights(list, made));
    getSelection()?.removeAllRanges();
    setPicked([]);
    return old ?? made[0];
  }
  function remove(highlight: Highlight) {
    const { restore } = removeById(highlights, highlight.id);
    change((list) => removeById(list, highlight.id).rest);
    undo(highlight.area ? "Highlight" : "Note", () => change(restore));
    setDialog(null);
  }

  const dialogOpen = dialog !== null;
  useEffect(() => {
    if (dialogOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !e.defaultPrevented && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dialogOpen, onClose]);

  const tools = (
    <>
      <div className="flex min-h-12 items-center gap-1">
        {picked.length > 0 ? (
          // A tap must not clear the selection first
          <div role="group" aria-label="Selected words" className="flex w-full items-center" onPointerDown={(e) => e.preventDefault()}>
            {COLORS.map(({ color, label }) => (
              <ToolButton key={color} label={`Highlight in ${label.toLowerCase()}`} onClick={() => highlightPicked(color)}>
                <span className="h-6 w-6 rounded-full" style={{ backgroundColor: MARKER[color] }} />
              </ToolButton>
            ))}
            <Button
              variant="outline"
              className="ml-auto"
              onClick={() => {
                const highlight = highlightPicked();
                if (highlight) setDialog({ highlight, card: true });
              }}
            >
              <Brain /> Flashcard
            </Button>
          </div>
        ) : (
          <p className="px-2 text-[13px] text-ink-soft">{doc ? "Select words to highlight them or make a flashcard." : ""}</p>
        )}
      </div>
      <div role="toolbar" aria-label="PDF" className="flex items-center justify-between gap-0.5 max-[359px]:gap-0">
        <ToolButton label={`Highlights and notes (${highlights.length})`} onClick={() => setDialog("list")}>
          <span className="relative">
            <ListTree className="h-5 w-5" />
            {highlights.length > 0 && (
              <span aria-hidden className="absolute -top-2 -right-3 min-w-4 rounded-full bg-[var(--ws-accent)] px-1 text-center text-[11px] leading-4 font-semibold text-on-accent">
                {highlights.length}
              </span>
            )}
          </span>
        </ToolButton>
        <ToolButton
          label="Add a note to this page"
          disabled={!doc}
          onClick={() => setDialog({ highlight: { id: makeId("hl"), page: current, text: "", color: "yellow", createdAt: Date.now() }, isNew: true })}
        >
          <StickyNote className="h-5 w-5" />
        </ToolButton>
        <span className="min-w-16 text-center text-[13px] text-ink-soft tabular-nums">{doc && `${current} of ${doc.numPages}`}</span>
        <ToolButton label="Zoom out" disabled={!doc || zoom <= 1} onClick={() => zoomBy(1 / 1.4)}><ZoomOut className="h-5 w-5" /></ToolButton>
        <ToolButton label="Zoom in" disabled={!doc || zoom >= MAX_ZOOM} onClick={() => zoomBy(1.4)}><ZoomIn className="h-5 w-5" /></ToolButton>
        <DoneButton onClick={onClose} />
      </div>
    </>
  );

  return (
    <>
      <FullPage page={page} kind="PDF" className={className} onRename={(title) => onChange({ title })} tools={tools}>
        {doc ? (
          <div ref={setScroller} onScroll={onScroll} tabIndex={0} role="region" aria-label="Pages" className="relative h-full overflow-auto overscroll-contain bg-canvas [overflow-anchor:none] [touch-action:pan-x_pan-y]">
            <div ref={inner} className="flex w-max min-w-full flex-col py-3" style={{ gap: GAP }}>
              {fit > 0 &&
                Array.from({ length: doc.numPages }, (_, i) => (
                  <PdfSheet
                    key={i}
                    doc={doc}
                    number={i + 1}
                    width={width}
                    shape={shape}
                    scroller={scroller}
                    highlights={highlights.filter((h) => h.page === i + 1)}
                    onOpen={(highlight) => setDialog({ highlight })}
                  />
                ))}
            </div>
          </div>
        ) : (
          <div className="flex h-full items-center justify-center bg-canvas">
            {missing ? (
              <EmptyState
                icon={FileUp}
                title={`Pick “${info.name}” once more`}
                hint="PDFs stay on the device where you picked them. Your highlights and notes are already here and go back in their place."
              >
                <PdfPicker label="Pick the PDF" onPick={pickAgain} />
              </EmptyState>
            ) : (
              <p role="status" className="px-6 text-center text-[13px] text-ink-soft">{problem || "Opening…"}</p>
            )}
          </div>
        )}
      </FullPage>
      {dialog === "list" && (
        <HighlightList
          highlights={highlights}
          onClose={() => setDialog(null)}
          onOpen={(highlight) => {
            if (!doc) return setDialog({ highlight });
            setDialog(null);
            goTo(highlight.page, highlight.area ? Math.max(0, readArea(highlight.area)[0].top - 8) : 0);
          }}
        />
      )}
      {dialog !== null && typeof dialog === "object" && !dialog.card && (
        <HighlightDialog
          key={dialog.highlight.id}
          highlight={dialog.highlight}
          isNew={Boolean(dialog.isNew)}
          flashcards={flashcards}
          onSave={save}
          onCard={(highlight) => {
            save(highlight);
            setDialog({ highlight, card: true });
          }}
          onDelete={() => remove(dialog.highlight)}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog !== null && typeof dialog === "object" && dialog.card && (
        <CardFromHighlight
          highlight={dialog.highlight}
          flashcards={flashcards}
          classId={classId}
          className={className}
          onDone={(title) => {
            setDialog(null);
            show({ key: "pdf-card", message: "Flashcard saved", detail: title, durationMs: 4_000 });
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}
