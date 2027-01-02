import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import {
  Bold,
  Check,
  Code,
  FileCode2,
  Heading2,
  Italic,
  List,
  ListChecks,
  Quote,
  Trash2,
  X,
} from "lucide-react";
import { useFocusTrap } from "@/hooks/useFocusTrap";
import { toNoteMarkdown } from "@/lib/legacyNotes";
import { noteExtensions } from "@/lib/noteMarkdown";
import { storage } from "@/lib/storage";
import { onFileChange } from "@/lib/sync/fileEvents";
import { mergeText } from "@/lib/sync/merge";
import { PlannerFields } from "./PlannerFields";
import type { HubClass } from "@/types/hub";
import type { ModuleSchema, WorkspaceItem } from "@/types/records";

interface NoteDrawerProps {
  item: WorkspaceItem | null;
  schema: ModuleSchema;
  classes: HubClass[];
  onClose: () => void;
  onUpdateItem: (
    id: string,
    patch: Partial<Omit<WorkspaceItem, "id" | "collection" | "pageId">>,
  ) => void;
  onDeleteItem: (id: string) => void;
  onSaveNote: (
    item: WorkspaceItem,
    markdown: string,
    plainText: string,
  ) => Promise<void>;
}

export function NoteDrawer({
  item,
  schema,
  classes,
  onClose,
  onUpdateItem,
  onDeleteItem,
  onSaveNote,
}: NoteDrawerProps) {
  const [savedState, setSavedState] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  /** Latest unsaved edit, tied to the item it was typed into */
  const pendingRef = useRef<{
    item: WorkspaceItem;
    markdown: string;
    plainText: string;
    timer: number;
  } | null>(null);
  const currentItemRef = useRef<WorkspaceItem | null>(item);
  const onSaveNoteRef = useRef(onSaveNote);
  const panelRef = useRef<HTMLElement | null>(null);
  useFocusTrap(panelRef, item !== null);

  useEffect(() => {
    currentItemRef.current = item;
    onSaveNoteRef.current = onSaveNote;
  }, [item, onSaveNote]);

  const discardPending = useCallback(() => {
    if (pendingRef.current) window.clearTimeout(pendingRef.current.timer);
    pendingRef.current = null;
  }, []);

  const flushPending = useCallback(() => {
    const pending = pendingRef.current;
    if (!pending) return;
    discardPending();
    const report = (state: "saved" | "error") => {
      // Ignore the result once another note is open or more typing is pending
      if (currentItemRef.current?.id === pending.item.id && !pendingRef.current) {
        setSavedState(state);
      }
    };
    onSaveNoteRef
      .current(pending.item, pending.markdown, pending.plainText)
      .then(
        () => report("saved"),
        (err) => {
          console.warn("[notes] Save failed:", err);
          report("error");
        },
      );
  }, [discardPending]);

  // Closing the tab or switching apps must not drop the last few keystrokes
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") flushPending();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flushPending);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flushPending);
    };
  }, [flushPending]);

  const editor = useEditor({
    extensions: noteExtensions,
    editorProps: {
      attributes: {
        class: "ws-tiptap min-h-[260px] focus:outline-none",
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": "Note",
      },
    },
    onUpdate: ({ editor: ed }) => {
      const target = currentItemRef.current;
      if (!target) return;
      setSavedState("saving");
      discardPending();
      pendingRef.current = {
        item: target,
        markdown: ed.getMarkdown().trim(),
        plainText: ed.getText({ blockSeparator: " " }),
        timer: window.setTimeout(flushPending, 320),
      };
    },
  });

  const active = useEditorState({
    editor,
    selector: ({ editor: ed }) => ({
      bold: ed?.isActive("bold") ?? false,
      italic: ed?.isActive("italic") ?? false,
      heading: ed?.isActive("heading", { level: 2 }) ?? false,
      bulletList: ed?.isActive("bulletList") ?? false,
      taskList: ed?.isActive("taskList") ?? false,
      blockquote: ed?.isActive("blockquote") ?? false,
      code: ed?.isActive("code") ?? false,
    }),
  });

  // Load the linked Markdown page whenever the selected item changes
  const itemId = item?.id;
  const pageId = item?.pageId;
  useEffect(() => {
    if (!itemId || !pageId || !editor) return;
    let cancelled = false;
    setSavedState("idle");
    // Read-only until loaded, so typing can't overwrite a note we haven't read
    editor.setEditable(false, false);
    editor.commands.clearContent(false);

    const load = async () =>
      toNoteMarkdown((await storage.readMarkdown(pageId)) ?? "");
    load().then(
      (content) => {
        if (cancelled) return;
        editor.commands.setContent(content, {
          contentType: "markdown",
          emitUpdate: false,
        });
        editor.setEditable(true, false);
      },
      (err) => {
        console.warn(`[notes] Failed to load ${pageId}:`, err);
        if (!cancelled) setSavedState("error");
      },
    );

    return () => {
      cancelled = true;
      flushPending();
    };
  }, [itemId, pageId, editor, flushPending]);

  // The open note may also be edited on another device or in another window
  useEffect(() => {
    if (!pageId || !editor) return;
    return onFileChange(({ path, previous, next }) => {
      if (path !== `pages/${pageId}.md` || next === null) return;
      const unsaved = pendingRef.current?.markdown;
      const merged =
        unsaved === undefined ? next : mergeText(path, previous, unsaved, next);
      const cursor = editor.state.selection.anchor;
      editor.commands.setContent(merged, {
        contentType: "markdown",
        // Anything merged in still has to be saved
        emitUpdate: merged !== next,
      });
      if (merged === next) discardPending();
      if (editor.isFocused) {
        editor.commands.setTextSelection(
          Math.min(cursor, editor.state.doc.content.size),
        );
      }
    });
  }, [pageId, editor, discardPending]);

  async function handleDelete(target: WorkspaceItem) {
    const pending = pendingRef.current;
    discardPending();
    onClose();
    // Saved first, so Undo brings back the last few words as well
    if (pending) {
      await onSaveNote(pending.item, pending.markdown, pending.plainText).catch(
        (err) => console.warn("[notes] Save failed:", err),
      );
    }
    onDeleteItem(target.id);
  }

  // Close drawer on Escape
  useEffect(() => {
    if (!item) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !e.defaultPrevented) onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [item, onClose]);

  const toolbarBtn = (
    active: boolean,
    label: string,
    onClick: () => void,
    icon: React.ReactNode,
  ) => (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
        active
          ? "bg-line/[0.12] text-[var(--ws-accent)]"
          : "text-ink-soft hover:bg-line/[0.07] hover:text-ink"
      }`}
    >
      {icon}
    </button>
  );

  const drawer = (
    <AnimatePresence>
      {item && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.button
            type="button"
            aria-hidden="true"
            tabIndex={-1}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/55 backdrop-blur-[2px]"
          />

          <motion.aside
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={`Note: ${item.title || "Untitled"}`}
            tabIndex={-1}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 360, damping: 34 }}
            className="relative z-10 flex h-full w-full max-w-[540px] flex-col border-l border-line/[0.1] pt-[env(safe-area-inset-top)] outline-none shadow-[0_0_60px_rgb(0_0_0/calc(0.65*var(--shadow-k)))]"
            style={{ backgroundColor: "var(--bg-sidebar)" }}
          >
            {/* Header */}
            <div className="flex h-13 shrink-0 items-center justify-between border-b border-line/[0.08] px-4">
              <div
                role="status"
                className="flex min-w-0 items-center gap-2 text-[11px] text-ink-soft"
              >
                <FileCode2
                  className="h-3.5 w-3.5 shrink-0"
                  style={{ color: "var(--ws-accent)" }}
                />
                <span className="truncate font-mono">
                  pages/{item.pageId}.md
                </span>
                {savedState === "saving" && (
                  <span className="text-ink-muted">· Saving…</span>
                )}
                {savedState === "error" && (
                  <span className="shrink-0 text-danger">· Not saved</span>
                )}
                {savedState === "saved" && (
                  <span className="inline-flex items-center gap-0.5 text-[var(--ws-accent)]">
                    <Check className="h-3 w-3" />
                    Saved
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => void handleDelete(item)}
                  aria-label="Delete item"
                  title="Delete"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-red-500/15 hover:text-danger"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close drawer"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-line/[0.07] hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Metadata + TipTap Body */}
            <div className="flex-1 overflow-y-auto px-5 pt-5 pb-[calc(1.25rem+var(--home-line))] max-sm:pb-[calc(var(--sheet-bottom)+5rem)]">
              <input
                type="text"
                value={item.title}
                onChange={(e) =>
                  onUpdateItem(item.id, { title: e.target.value })
                }
                aria-label="Title"
                placeholder={`Untitled ${schema.singular}`}
                className="w-full bg-transparent text-2xl font-semibold tracking-tight text-ink placeholder:text-ink-muted focus:outline-none"
              />

              {/* Compact property table */}
              <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-xl border border-line/[0.08] bg-line/[0.02] p-3 text-[12px]">
                <label className="space-y-1">
                  <span className="text-[11px] font-medium tracking-wider text-ink-muted uppercase">
                    Date
                  </span>
                  <input
                    type="date"
                    value={item.date}
                    onChange={(e) => {
                      // Clearing the field would hide the item from the calendar
                      if (e.target.value) {
                        onUpdateItem(item.id, { date: e.target.value });
                      }
                    }}
                    className="w-full rounded-md border border-line/[0.08] bg-canvas px-2 py-1 font-mono text-[11px] text-ink focus:border-line/[0.2] focus:outline-none"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-medium tracking-wider text-ink-muted uppercase">
                    Status
                  </span>
                  <select
                    value={item.status}
                    onChange={(e) =>
                      onUpdateItem(item.id, { status: e.target.value })
                    }
                    className="w-full rounded-md border border-line/[0.08] bg-canvas px-2 py-1 text-[11px] text-ink focus:border-line/[0.2] focus:outline-none"
                  >
                    {schema.statuses.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-medium tracking-wider text-ink-muted uppercase">
                    Tag
                  </span>
                  <select
                    value={item.tag}
                    onChange={(e) =>
                      onUpdateItem(item.id, { tag: e.target.value })
                    }
                    className="w-full rounded-md border border-line/[0.08] bg-canvas px-2 py-1 text-[11px] text-ink focus:border-line/[0.2] focus:outline-none"
                  >
                    {schema.tags.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-medium tracking-wider text-ink-muted uppercase">
                    Detail
                  </span>
                  <input
                    type="text"
                    value={item.metric}
                    onChange={(e) =>
                      onUpdateItem(item.id, { metric: e.target.value })
                    }
                    placeholder={schema.metricPlaceholder}
                    className="w-full rounded-md border border-line/[0.08] bg-canvas px-2 py-1 text-[11px] text-ink placeholder:text-ink-muted focus:border-line/[0.2] focus:outline-none"
                  />
                </label>

                {schema.collection === "planner" && (
                  <PlannerFields
                    item={item}
                    classes={classes}
                    onChange={(patch) => onUpdateItem(item.id, patch)}
                  />
                )}
              </div>

              {/* Minimalist TipTap Toolbar */}
              {editor && active && (
                <div
                  role="toolbar"
                  aria-label="Formatting"
                  className="mt-4 flex flex-wrap items-center gap-0.5 rounded-t-xl border border-b-0 border-line/[0.08] bg-canvas/65 px-2 py-1.5"
                >
                  {toolbarBtn(
                    active.bold,
                    "Bold",
                    () => editor.chain().focus().toggleBold().run(),
                    <Bold className="h-3.5 w-3.5" />,
                  )}
                  {toolbarBtn(
                    active.italic,
                    "Italic",
                    () => editor.chain().focus().toggleItalic().run(),
                    <Italic className="h-3.5 w-3.5" />,
                  )}
                  {toolbarBtn(
                    active.heading,
                    "Heading",
                    () =>
                      editor.chain().focus().toggleHeading({ level: 2 }).run(),
                    <Heading2 className="h-3.5 w-3.5" />,
                  )}
                  <span className="mx-1 h-4 w-px bg-line/[0.09]" />
                  {toolbarBtn(
                    active.bulletList,
                    "Bullet list",
                    () => editor.chain().focus().toggleBulletList().run(),
                    <List className="h-3.5 w-3.5" />,
                  )}
                  {toolbarBtn(
                    active.taskList,
                    "Task checklist",
                    () => editor.chain().focus().toggleTaskList().run(),
                    <ListChecks className="h-3.5 w-3.5" />,
                  )}
                  {toolbarBtn(
                    active.blockquote,
                    "Quote",
                    () => editor.chain().focus().toggleBlockquote().run(),
                    <Quote className="h-3.5 w-3.5" />,
                  )}
                  {toolbarBtn(
                    active.code,
                    "Inline code",
                    () => editor.chain().focus().toggleCode().run(),
                    <Code className="h-3.5 w-3.5" />,
                  )}
                </div>
              )}

              {/* Editor Canvas */}
              <div
                className="rounded-b-xl border border-line/[0.08] p-4"
                style={{ backgroundColor: "var(--bg-canvas)" }}
              >
                <EditorContent editor={editor} />
              </div>
            </div>
            {/* The X at the top is out of a thumb's reach on a phone */}
            <button type="button" onClick={onClose} aria-label="Close" className="sheet-close flex items-center justify-center sm:hidden">
              <X />
            </button>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );

  if (typeof document === "undefined") return null;
  return createPortal(drawer, document.body);
}
