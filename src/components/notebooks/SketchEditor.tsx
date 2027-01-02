import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  ArrowUpRight,
  Check,
  Circle,
  CircuitBoard,
  Copy,
  Eraser,
  Hand,
  Minus,
  PenLine,
  Redo2,
  RotateCw,
  Shapes,
  Square,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useFocusTrap } from "@/hooks/useFocusTrap";
import { usePersistedState } from "@/hooks/usePersistedState";
import { makeId } from "@/lib/id";
import { sketchFile } from "@/lib/notebooks";
import { boundsOf, emptySketch, GRID, movedBy, PART_KINDS, PARTS, redo, snap, turned, undo, withSteps, type Step } from "@/lib/sketch";
import type { InkColor, Mark, NotebookPage, PartKind, ShapeKind, SketchState } from "@/types/notebooks";
import { INK } from "./drawMarks";
import { SketchCanvas, type SketchHandle, type Tool } from "./SketchCanvas";

type Icon = ComponentType<{ className?: string }>;
const TOOLS: { tool: Tool; label: string; icon: Icon }[] = [
  { tool: "pen", label: "Pen", icon: PenLine },
  { tool: "eraser", label: "Eraser", icon: Eraser },
  { tool: "shape", label: "Shapes", icon: Shapes },
  { tool: "part", label: "Circuit symbols", icon: CircuitBoard },
  { tool: "move", label: "Move", icon: Hand },
];
const SHAPES: { shape: ShapeKind; label: string; icon: Icon }[] = [
  { shape: "line", label: "Line", icon: Minus },
  { shape: "arrow", label: "Arrow", icon: ArrowUpRight },
  { shape: "box", label: "Box", icon: Square },
  { shape: "circle", label: "Circle", icon: Circle },
];
const COLORS: { color: InkColor; label: string }[] = [
  { color: "ink", label: "Black or white" },
  { color: "red", label: "Red" },
  { color: "orange", label: "Orange" },
  { color: "green", label: "Green" },
  { color: "blue", label: "Blue" },
];
const SIZES = [
  { size: 7, label: "Thin" },
  { size: 13, label: "Medium" },
  { size: 26, label: "Thick" },
];

function ToolButton({
  label,
  pressed,
  disabled,
  onClick,
  className = "",
  children,
}: {
  label: string;
  pressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl disabled:opacity-35 max-[359px]:w-9 ${
        pressed ? "bg-[var(--ws-accent-soft)] text-[var(--ws-accent)]" : "text-ink-soft enabled:hover:bg-line/[0.07] enabled:hover:text-ink"
      } ${className}`}
    >
      {children}
    </button>
  );
}

/** One sketch, over the whole screen. Every line is saved as soon as it's drawn. */
export function SketchEditor({
  page,
  className,
  onRename,
  onClose,
}: {
  page: NotebookPage;
  /** The class it belongs to */
  className: string;
  onRename: (title: string) => void;
  onClose: () => void;
}) {
  const { state, hydrated, update } = usePersistedState<SketchState>({
    fileName: sketchFile(page.id),
    createInitial: emptySketch,
    isValid: (s) => s.version === 1 && Array.isArray(s.marks),
  });
  const { marks } = state;
  const [tool, setTool] = useState<Tool>("pen");
  const [color, setColor] = useState<InkColor>("ink");
  const [size, setSize] = useState(SIZES[0].size);
  const [shape, setShape] = useState<ShapeKind>("line");
  const [part, setPart] = useState<PartKind>("resistor");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [steps, setSteps] = useState<{ done: Step[]; undone: Step[] }>({ done: [], undone: [] });
  const canvas = useRef<SketchHandle>(null);
  const panel = useRef<HTMLDivElement>(null);
  useFocusTrap(panel, true);

  const selected = marks.find((m) => m.id === selectedId);
  const change = (next: (marks: Mark[]) => Mark[]) => update((prev) => ({ ...prev, marks: next(prev.marks) }));
  function run(step: Step) {
    change((now) => withSteps(now, step));
    setSteps(({ done }) => ({ done: [...done, step], undone: [] }));
  }
  function goBack() {
    const step = steps.done[steps.done.length - 1];
    if (!step) return;
    change((now) => undo(now, step));
    setSteps({ done: steps.done.slice(0, -1), undone: [...steps.undone, step] });
  }
  function goForward() {
    const step = steps.undone[steps.undone.length - 1];
    if (!step) return;
    change((now) => redo(now, step));
    setSteps({ done: [...steps.done, step], undone: steps.undone.slice(0, -1) });
  }
  const replace = (after: Mark) => selected && run([{ before: selected, after }]);
  const removeSelected = () => selected && run([{ before: selected, index: marks.indexOf(selected) }]);
  function copySelected() {
    if (!selected) return;
    const copy = { ...movedBy(selected, 0, snap(boundsOf(selected).height) + GRID * 3), id: makeId("m") };
    run([{ after: copy }]);
    setSelectedId(copy.id);
  }
  function choose(next: Tool) {
    setTool(next);
    setSelectedId(null);
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const typing = (e.target as HTMLElement).closest?.("input");
      const key = e.key.toLowerCase();
      if (e.key === "Escape") {
        if (selectedId) setSelectedId(null);
        else onClose();
      } else if (typing) return;
      else if ((e.ctrlKey || e.metaKey) && (key === "z" || key === "y")) {
        e.preventDefault();
        if (key === "y" || e.shiftKey) goForward();
        else goBack();
      } else if (key === "delete" || key === "backspace") removeSelected();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const dark = document.documentElement.classList.contains("dark") ? 1 : 0;
  const inks = (
    <div role="group" aria-label="Color" className="flex shrink-0">
      {COLORS.map(({ color: c, label }) => (
        <ToolButton key={c} label={label} pressed={color === c} onClick={() => setColor(c)} className="max-sm:w-9">
          <span
            className={`h-5 w-5 rounded-full ${color === c ? "ring-2 ring-[var(--ws-accent)] ring-offset-2 ring-offset-sidebar" : ""}`}
            style={{ backgroundColor: INK[c][dark] }}
          />
        </ToolButton>
      ))}
    </div>
  );
  const divider = <span aria-hidden className="mx-1 h-6 w-px shrink-0 bg-line/[0.12]" />;

  return createPortal(
    <div
      ref={panel}
      role="dialog"
      aria-modal="true"
      aria-label={`Sketch: ${page.title || "Untitled"}`}
      tabIndex={-1}
      className="fixed inset-0 z-50 flex flex-col bg-sidebar pt-[env(safe-area-inset-top)] outline-none"
    >
      <div className="flex h-12 shrink-0 items-center gap-3 border-b border-line/[0.08] px-4">
        <input
          type="text"
          value={page.title}
          onChange={(e) => onRename(e.target.value)}
          aria-label="Title"
          placeholder="Untitled"
          className="h-10 min-w-0 flex-1 bg-transparent text-[16px] font-semibold text-ink placeholder:text-ink-muted focus:outline-none"
        />
        <span className="max-w-[40%] truncate text-[12.5px] text-ink-soft">{className}</span>
      </div>

      <div className="min-h-0 flex-1">
        {hydrated && (
          <SketchCanvas
            marks={marks}
            tool={tool}
            color={color}
            size={size}
            shape={shape}
            part={part}
            selected={selectedId}
            onSelect={(id) => {
              setSelectedId(id);
              if (id) setTool("move");
            }}
            onStep={run}
            handle={canvas}
          />
        )}
      </div>

      <div className="shrink-0 border-t border-line/[0.08] pb-[max(var(--sheet-bottom,0px),0.25rem)]">
        <div className="mx-auto max-w-3xl px-2">
          <div className="flex min-h-14 items-center overflow-x-auto [scrollbar-width:none]">
            {tool === "pen" && inks}
            {tool === "shape" && (
              <div role="group" aria-label="Shape" className="flex shrink-0">
                {SHAPES.map(({ shape: s, label, icon: Icon }) => (
                  <ToolButton key={s} label={label} pressed={shape === s} onClick={() => setShape(s)}>
                    <Icon className={`h-5 w-5 ${s === "line" ? "-rotate-45" : ""}`} />
                  </ToolButton>
                ))}
              </div>
            )}
            {tool === "shape" && <>{divider}{inks}</>}
            {(tool === "pen" || tool === "shape") && (
              <>
                {divider}
                <div role="group" aria-label="Thickness" className="flex shrink-0">
                  {SIZES.map((s, i) => (
                    <ToolButton key={s.size} label={s.label} pressed={size === s.size} onClick={() => setSize(s.size)} className="max-sm:w-9">
                      <span className="w-5 rounded-full bg-current" style={{ height: 2 + i * 3 }} />
                    </ToolButton>
                  ))}
                </div>
              </>
            )}
            {tool === "part" && (
              <div role="group" aria-label="Circuit symbol" className="flex shrink-0 gap-1">
                {PART_KINDS.map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    aria-pressed={part === kind}
                    onClick={() => setPart(kind)}
                    className={`flex h-14 w-17 shrink-0 flex-col items-center justify-center rounded-xl text-[11px] ${
                      part === kind ? "bg-[var(--ws-accent-soft)] text-[var(--ws-accent)]" : "text-ink-soft hover:bg-line/[0.07] hover:text-ink"
                    }`}
                  >
                    <svg viewBox="-190 -190 380 380" aria-hidden className="h-8 w-12" fill="none" stroke="currentColor" strokeWidth={14} strokeLinecap="round" strokeLinejoin="round">
                      <path d={PARTS[kind].path} />
                    </svg>
                    {PARTS[kind].label}
                  </button>
                ))}
              </div>
            )}
            {tool === "eraser" && <p className="px-2 text-[13px] text-ink-soft">Rub over a line to remove all of it.</p>}
            {tool === "move" && !selected && <p className="px-2 text-[13px] text-ink-soft">Tap something you drew to move or change it.</p>}
            {tool === "move" && selected && (
              <>
                {selected.kind === "part" && (
                  <>
                    <input
                      key={selected.id}
                      type="text"
                      maxLength={24}
                      defaultValue={selected.label ?? ""}
                      onBlur={(e) => {
                        const label = e.target.value.trim();
                        if (label !== (selected.label ?? "")) replace({ ...selected, label: label || undefined });
                      }}
                      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                      aria-label="Label"
                      placeholder="Label, e.g. 10 kΩ"
                      className="h-10 w-40 min-w-0 shrink rounded-lg border border-line/[0.1] bg-canvas px-3 text-[16px] text-ink placeholder:text-ink-muted focus:border-line/[0.25] focus:outline-none sm:text-[14px]"
                    />
                    <ToolButton label="Turn" onClick={() => replace(turned(selected))}><RotateCw className="h-5 w-5" /></ToolButton>
                  </>
                )}
                <ToolButton label="Copy" onClick={copySelected}><Copy className="h-5 w-5" /></ToolButton>
                <ToolButton label="Remove" onClick={removeSelected} className="hover:text-danger"><Trash2 className="h-5 w-5" /></ToolButton>
              </>
            )}
            <div className="ml-auto flex shrink-0 max-sm:hidden">
              <ToolButton label="Zoom out" onClick={() => canvas.current?.zoom(1 / 1.4)}><ZoomOut className="h-5 w-5" /></ToolButton>
              <ToolButton label="Zoom in" onClick={() => canvas.current?.zoom(1.4)}><ZoomIn className="h-5 w-5" /></ToolButton>
            </div>
          </div>
          <div role="toolbar" aria-label="Drawing" className="flex items-center justify-between gap-0.5 max-[359px]:gap-0">
            {TOOLS.map(({ tool: t, label, icon: Icon }) => (
              <ToolButton key={t} label={label} pressed={tool === t} onClick={() => choose(t)}><Icon className="h-5 w-5" /></ToolButton>
            ))}
            <span aria-hidden className="h-6 w-px shrink-0 bg-line/[0.12]" />
            <ToolButton label="Undo" disabled={steps.done.length === 0} onClick={goBack}><Undo2 className="h-5 w-5" /></ToolButton>
            <ToolButton label="Redo" disabled={steps.undone.length === 0} onClick={goForward}><Redo2 className="h-5 w-5" /></ToolButton>
            <button
              type="button"
              onClick={onClose}
              aria-label="Done"
              title="Done"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--ws-accent)] text-on-accent max-[359px]:w-9"
            >
              <Check className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
