// @vitest-environment happy-dom
import { Editor, type EditorOptions } from "@tiptap/core";
import { afterEach, describe, expect, it } from "vitest";
import { isLegacyHtml } from "./legacyNotes";
import { htmlToMarkdown, noteExtensions } from "./noteMarkdown";
import { plainTextToMarkdown } from "./plainText";

const editors: Editor[] = [];

function open(options: Partial<EditorOptions>): Editor {
  const editor = new Editor({ extensions: noteExtensions, ...options });
  editors.push(editor);
  return editor;
}

// An editor left open still looks at the page after the tests, which fails now and then
afterEach(() => editors.splice(0).forEach((editor) => editor.destroy()));

function load(markdown: string): Editor {
  const editor = open({});
  editor.commands.setContent(markdown, { contentType: "markdown" });
  return editor;
}

function normalized(html: string): string {
  const editor = open({ content: html });
  return withoutTrailingLine(editor.getHTML());
}

/** The live editor keeps an empty last line to type in; it is never saved. */
function withoutTrailingLine(html: string): string {
  return html.replace(/(<p><\/p>)+$/, "");
}

describe("notes saved as Markdown", () => {
  it.each([
    '<h2>Prep</h2><ul data-type="taskList"><li data-type="taskItem" data-checked="true"><p>Refresh <strong>rates</strong></p></li><li data-type="taskItem" data-checked="false"><p>Maps</p></li></ul>',
    "<p># not a heading</p><p>- not a list</p><p>1. not numbered</p><p>+ plus</p><p>---</p><p>===</p><p>&gt; not a quote</p>",
    "<p>first line<br># second<br>2) third</p>",
    "<p>a * b * c _x_ snake_case `tick` [x](y) \\ &amp; &lt;b&gt;</p>",
    "<p>one</p><p></p><p></p><p>two</p>",
    "<blockquote><p>q1</p><p>q2</p></blockquote><ul><li><p>a</p><ul><li><p>nested</p></li></ul></li></ul>",
    '<pre><code class="language-js">let a = `x`;\n\n&lt;b&gt; # no</code></pre>',
    "<p><u>under</u> <s>strike</s> <em>it</em></p>",
  ])("survives a save and reload: %s", (html) => {
    const reloaded = load(htmlToMarkdown(html)).getHTML();
    expect(withoutTrailingLine(reloaded)).toBe(normalized(html));
  });

  it("writes Markdown that other editors understand", () => {
    expect(htmlToMarkdown("<h2>Day</h2><p>Some <strong>bold</strong></p>")).toBe(
      "## Day\n\nSome **bold**",
    );
  });

  it("keeps quickly captured text literal", () => {
    const text = "# 1 *idea* <b>x</b> & [link]\n- 5 degrees\n1. first";
    expect(load(plainTextToMarkdown(text)).getText()).toBe(text);
  });

  it("only treats old saved HTML as HTML", () => {
    expect(isLegacyHtml("<p>Hi</p>")).toBe(true);
    expect(isLegacyHtml("<h2>A</h2><p>B</p>")).toBe(true);
    expect(isLegacyHtml("")).toBe(false);
    expect(isLegacyHtml("Plain <p>")).toBe(false);
    expect(isLegacyHtml(htmlToMarkdown("<p>&lt;p&gt;x&lt;/p&gt;</p>"))).toBe(false);
  });
});
