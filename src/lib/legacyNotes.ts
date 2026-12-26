import { db } from "./db";
import { storage } from "./storage";

/**
 * Notes used to be saved as HTML inside `.md` files. Markdown written by the
 * editor never starts this way, because it encodes a literal `<`.
 */
export function isLegacyHtml(contents: string): boolean {
  const text = contents.trim();
  return (
    /^<(p|h[1-6]|ul|ol|blockquote|pre|hr)[\s>/]/i.test(text) &&
    /(<\/(p|h[1-6]|ul|ol|blockquote|pre)>|<hr\s*\/?>)$/i.test(text)
  );
}

/** Returns the note as Markdown, loading the converter only when it is needed. */
export async function toNoteMarkdown(contents: string): Promise<string> {
  if (!isLegacyHtml(contents)) return contents;
  const { htmlToMarkdown } = await import("./noteMarkdown");
  return htmlToMarkdown(contents);
}

/** One-time upgrade of notes saved by earlier versions; a no-op afterwards. */
export async function convertLegacyNotes(): Promise<void> {
  const legacy = await db.pages.filter((p) => isLegacyHtml(p.markdown)).toArray();
  for (const page of legacy) {
    const markdown = await toNoteMarkdown(page.markdown);
    await storage.replaceFile(`pages/${page.id}.md`, page.markdown, markdown);
  }
}
