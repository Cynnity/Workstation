import type { ReactNode } from "react";
import { EditorContent, useEditorState, type Editor } from "@tiptap/react";
import { Bold, Code, Heading2, Italic, List, ListChecks, Quote } from "lucide-react";

const toolbarBtn = (
  active: boolean,
  label: string,
  onClick: () => void,
  icon: ReactNode,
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

/** The note of `useNoteEditor` with its formatting buttons. */
export function NoteEditor({ editor, className = "" }: { editor: Editor | null; className?: string }) {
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

  return (
    <div className={className}>
      {editor && active && (
        <div
          role="toolbar"
          aria-label="Formatting"
          className="flex flex-wrap items-center gap-0.5 rounded-t-xl border border-b-0 border-line/[0.08] bg-canvas/65 px-2 py-1.5"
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
      <div className="rounded-b-xl border border-line/[0.08] p-4" style={{ backgroundColor: "var(--bg-canvas)" }}>
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
