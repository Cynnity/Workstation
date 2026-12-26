/**
 * Escapes typed text so it reads back literally as a Markdown note. Kept apart
 * from `noteMarkdown.ts` so quick capture doesn't load the whole editor.
 */
export function plainTextToMarkdown(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/[\\`*_[\]~]/g, "\\$&")
    .split("\n")
    .map((line) =>
      line
        .trim()
        .replace(/^(#{1,6}|[-+])(?=\s|$)/, "\\$1")
        .replace(/^(\d{1,9})([.)])(?=\s|$)/, "$1\\$2")
        .replace(/^([-=])(?=\1*$)/, "\\$1"),
    )
    .join("  \n");
}
