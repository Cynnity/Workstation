import { Editor, type Extensions, type NodeConfig } from "@tiptap/core";
import { Paragraph } from "@tiptap/extension-paragraph";
import StarterKit from "@tiptap/starter-kit";
import TaskItem from "@tiptap/extension-task-item";
import TaskList from "@tiptap/extension-task-list";
import { Markdown } from "@tiptap/markdown";

/** Text such as "# 1 priority" or "- 5 degrees" must not reload as a heading or list. */
function escapeBlockMarkers(markdown: string): string {
  return markdown
    .split("\n")
    .map((line) =>
      line
        .replace(/^(\s*)(#{1,6}|[-+])(?=\s|$)/, "$1\\$2")
        .replace(/^(\s*\d{1,9})([.)])(?=\s|$)/, "$1\\$2")
        .replace(/^(\s*)([-=])(?=\2*\s*$)/, "$1\\$2"),
    )
    .join("\n");
}

type RenderMarkdown = (
  ...args: Parameters<NonNullable<NodeConfig["renderMarkdown"]>>
) => string;

// Declared with a `this` type it never uses
const renderParagraph = Paragraph.config.renderMarkdown as RenderMarkdown;

const NoteParagraph = Paragraph.extend({
  renderMarkdown: (node, helpers, context) =>
    escapeBlockMarkers(renderParagraph(node, helpers, context)),
});

/** Shared by the note editor and the converter so both agree on the format. */
export const noteExtensions: Extensions = [
  StarterKit.configure({ paragraph: false }),
  NoteParagraph,
  TaskList,
  TaskItem.configure({ nested: true }),
  Markdown,
];

export function htmlToMarkdown(html: string): string {
  const editor = new Editor({
    element: null,
    extensions: noteExtensions,
    content: html,
  });
  try {
    return editor.getMarkdown().trim();
  } finally {
    editor.destroy();
  }
}
