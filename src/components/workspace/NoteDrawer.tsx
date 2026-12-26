import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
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
import { storage } from "@/lib/storage";
import type { ModuleSchema, WorkspaceItem } from "@/types/records";

interface NoteDrawerProps {
  item: WorkspaceItem | null;
  schema: ModuleSchema;
  onClose: () => void;
  onUpdateItem: (
    id: string,
    patch: Partial<Omit<WorkspaceItem, "id" | "collection" | "pageId">>,
  ) => void;
  onDeleteItem: (id: string) => void;
  onSaveNote: (item: WorkspaceItem, html: string) => Promise<void>;
}

export function NoteDrawer({
  item,
  schema,
  onClose,
  onUpdateItem,
  onDeleteItem,
  onSaveNote,
}: NoteDrawerProps) {
  const [savedState, setSavedState] = useState<"idle" | "saving" | "saved">(
    "idle",
  );
  const saveTimerRef = useRef<number | null>(null);
  const currentItemRef = useRef<WorkspaceItem | null>(item);

  useEffect(() => {
    currentItemRef.current = item;
  }, [item]);

  const editor = useEditor({
    extensions: [
      StarterKit,
      TaskList,
      TaskItem.configure({ nested: true }),
    ],
    content: "<p></p>",
    editorProps: {
      attributes: {
        class: "ws-tiptap min-h-[260px] focus:outline-none",
      },
    },
    onUpdate: ({ editor: ed }) => {
      const target = currentItemRef.current;
      if (!target) return;
      setSavedState("saving");
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
      const html = ed.getHTML();
      saveTimerRef.current = window.setTimeout(() => {
        void onSaveNote(target, html).then(() => {
          setSavedState("saved");
        });
      }, 320);
    },
  });

  // Load linked Markdown/HTML page whenever selected item changes
  useEffect(() => {
    if (!item || !editor) return;
    let cancelled = false;
    setSavedState("idle");

    async function load() {
      const content = await storage.readMarkdown(item!.pageId);
      if (cancelled || !editor) return;
      editor.commands.setContent(content ?? "<p></p>", { emitUpdate: false });
    }

    void load();
    return () => {
      cancelled = true;
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [item?.id, editor]);

  // Close drawer on Escape
  useEffect(() => {
    if (!item) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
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
      title={label}
      className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
        active
          ? "bg-white/[0.12] text-[var(--ws-accent)]"
          : "text-[#a1a19e] hover:bg-white/[0.07] hover:text-[#ececea]"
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
            aria-label="Close note drawer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/55 backdrop-blur-[2px]"
          />

          <motion.aside
            role="dialog"
            aria-label={`${item.title} note drawer`}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 360, damping: 34 }}
            className="relative z-10 flex h-full w-full max-w-[540px] flex-col border-l border-white/[0.1] shadow-[0_0_60px_rgba(0,0,0,0.65)]"
            style={{ backgroundColor: "var(--bg-sidebar)" }}
          >
            {/* Header */}
            <div className="flex h-13 shrink-0 items-center justify-between border-b border-white/[0.08] px-4">
              <div className="flex min-w-0 items-center gap-2 text-[11px] text-[#a1a19e]">
                <FileCode2
                  className="h-3.5 w-3.5 shrink-0"
                  style={{ color: "var(--ws-accent)" }}
                />
                <span className="truncate font-mono">
                  pages/{item.pageId}.md
                </span>
                {savedState === "saving" && (
                  <span className="text-[#6e6e6b]">· Saving…</span>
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
                  onClick={() => {
                    onDeleteItem(item.id);
                    onClose();
                  }}
                  aria-label="Delete item"
                  title="Delete"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[#a1a19e] transition-colors hover:bg-red-500/15 hover:text-red-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close drawer"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[#a1a19e] transition-colors hover:bg-white/[0.07] hover:text-[#ececea]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Metadata + TipTap Body */}
            <div className="flex-1 overflow-y-auto px-5 py-5">
              <input
                type="text"
                value={item.title}
                onChange={(e) =>
                  onUpdateItem(item.id, { title: e.target.value })
                }
                placeholder={`Untitled ${schema.singular}`}
                className="w-full bg-transparent text-2xl font-semibold tracking-tight text-[#ececea] placeholder:text-[#6e6e6b] focus:outline-none"
              />

              {/* Compact property table */}
              <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3 text-[12px]">
                <label className="space-y-1">
                  <span className="text-[10px] font-medium tracking-wider text-[#6e6e6b] uppercase">
                    Date
                  </span>
                  <input
                    type="date"
                    value={item.date}
                    onChange={(e) =>
                      onUpdateItem(item.id, { date: e.target.value })
                    }
                    className="w-full rounded-md border border-white/[0.08] bg-[#141414] px-2 py-1 font-mono text-[11px] text-[#ececea] focus:border-white/[0.2] focus:outline-none"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[10px] font-medium tracking-wider text-[#6e6e6b] uppercase">
                    Status
                  </span>
                  <select
                    value={item.status}
                    onChange={(e) =>
                      onUpdateItem(item.id, { status: e.target.value })
                    }
                    className="w-full rounded-md border border-white/[0.08] bg-[#141414] px-2 py-1 text-[11px] text-[#ececea] focus:border-white/[0.2] focus:outline-none"
                  >
                    {schema.statuses.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[10px] font-medium tracking-wider text-[#6e6e6b] uppercase">
                    Tag
                  </span>
                  <select
                    value={item.tag}
                    onChange={(e) =>
                      onUpdateItem(item.id, { tag: e.target.value })
                    }
                    className="w-full rounded-md border border-white/[0.08] bg-[#141414] px-2 py-1 text-[11px] text-[#ececea] focus:border-white/[0.2] focus:outline-none"
                  >
                    {schema.tags.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[10px] font-medium tracking-wider text-[#6e6e6b] uppercase">
                    Detail
                  </span>
                  <input
                    type="text"
                    value={item.metric}
                    onChange={(e) =>
                      onUpdateItem(item.id, { metric: e.target.value })
                    }
                    placeholder={schema.metricPlaceholder}
                    className="w-full rounded-md border border-white/[0.08] bg-[#141414] px-2 py-1 text-[11px] text-[#ececea] placeholder:text-[#6e6e6b] focus:border-white/[0.2] focus:outline-none"
                  />
                </label>
              </div>

              {/* Minimalist TipTap Toolbar */}
              {editor && (
                <div className="mt-4 flex flex-wrap items-center gap-0.5 rounded-t-xl border border-b-0 border-white/[0.08] bg-[#141414]/65 px-2 py-1.5">
                  {toolbarBtn(
                    editor.isActive("bold"),
                    "Bold",
                    () => editor.chain().focus().toggleBold().run(),
                    <Bold className="h-3.5 w-3.5" />,
                  )}
                  {toolbarBtn(
                    editor.isActive("italic"),
                    "Italic",
                    () => editor.chain().focus().toggleItalic().run(),
                    <Italic className="h-3.5 w-3.5" />,
                  )}
                  {toolbarBtn(
                    editor.isActive("heading", { level: 2 }),
                    "Heading",
                    () =>
                      editor.chain().focus().toggleHeading({ level: 2 }).run(),
                    <Heading2 className="h-3.5 w-3.5" />,
                  )}
                  <span className="mx-1 h-4 w-px bg-white/[0.09]" />
                  {toolbarBtn(
                    editor.isActive("bulletList"),
                    "Bullet list",
                    () => editor.chain().focus().toggleBulletList().run(),
                    <List className="h-3.5 w-3.5" />,
                  )}
                  {toolbarBtn(
                    editor.isActive("taskList"),
                    "Task checklist",
                    () => editor.chain().focus().toggleTaskList().run(),
                    <ListChecks className="h-3.5 w-3.5" />,
                  )}
                  {toolbarBtn(
                    editor.isActive("blockquote"),
                    "Quote",
                    () => editor.chain().focus().toggleBlockquote().run(),
                    <Quote className="h-3.5 w-3.5" />,
                  )}
                  {toolbarBtn(
                    editor.isActive("code"),
                    "Inline code",
                    () => editor.chain().focus().toggleCode().run(),
                    <Code className="h-3.5 w-3.5" />,
                  )}
                </div>
              )}

              {/* Editor Canvas */}
              <div
                className="rounded-b-xl border border-white/[0.08] p-4"
                style={{ backgroundColor: "var(--bg-canvas)" }}
              >
                <EditorContent editor={editor} />
              </div>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );

  if (typeof document === "undefined") return null;
  return createPortal(drawer, document.body);
}
