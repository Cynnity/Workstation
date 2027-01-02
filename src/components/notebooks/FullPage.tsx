import { useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check } from "lucide-react";
import { useFocusTrap } from "@/hooks/useFocusTrap";
import type { NotebookPage } from "@/types/notebooks";

/** A notebook page over the whole screen. What you tap often is at the bottom, in reach of a thumb. */
export function FullPage({
  page,
  kind,
  className,
  onRename,
  tools,
  children,
}: {
  page: NotebookPage;
  /** "Sketch" or "PDF" */
  kind: string;
  /** The class it belongs to */
  className: string;
  onRename: (title: string) => void;
  tools: ReactNode;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useFocusTrap(panel, true);
  return createPortal(
    <div
      ref={panel}
      role="dialog"
      aria-modal="true"
      aria-label={`${kind}: ${page.title || "Untitled"}`}
      tabIndex={-1}
      data-full-page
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
      <div className="min-h-0 flex-1">{children}</div>
      <div className="shrink-0 border-t border-line/[0.08] pb-[max(var(--sheet-bottom,0px),0.25rem)]">
        <div className="mx-auto max-w-3xl px-2">{tools}</div>
      </div>
    </div>,
    document.body,
  );
}

export function ToolButton({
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

export function DoneButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Done"
      title="Done"
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--ws-accent)] text-on-accent max-[359px]:w-9"
    >
      <Check className="h-5 w-5" />
    </button>
  );
}
