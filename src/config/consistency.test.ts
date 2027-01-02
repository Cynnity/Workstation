import { describe, expect, it } from "vitest";

const files = Object.entries(
  import.meta.glob<string>("../**/*.tsx", { query: "?raw", import: "default", eager: true }),
);

/** Opening tags of a component, without the arrows of handlers ending them early. */
const tags = (code: string, name: string) =>
  [...code.matchAll(new RegExp(`<${name}\\b(?:=>|[^>])*>`, "g"))].map((m) => m[0]);

// One change should do for the whole app, so these looks are defined once
describe("shared looks", () => {
  it("finds the components", () => {
    expect(files.length).toBeGreaterThan(80);
  });

  it("accent buttons use variant=\"accent\"", () => {
    const byHand = files.filter(([, code]) =>
      tags(code, "Button").some((tag) => /(?<!hover:)bg-\[var\(--ws-accent\)\]|backgroundColor: "var\(--ws-accent\)"/.test(tag)),
    );
    expect(byHand.map(([file]) => file)).toEqual([]);
  });

  it("pop-ups take their colors from DialogContent", () => {
    const byHand = files.filter(([, code]) =>
      tags(code, "DialogContent").some((tag) => /\bbg-sidebar\b/.test(tag)),
    );
    expect(byHand.map(([file]) => file)).toEqual([]);
  });

  // iOS makes its own date and time boxes wider than their column, over what's next to them
  it("date and time boxes give up the iOS look", () => {
    const [css] = Object.values(import.meta.glob<string>("../index.css", { query: "?raw", import: "default", eager: true }));
    const rule = css.match(/@supports \(-webkit-touch-callout: none\) \{\s*(input:is\([^{]*\{[^}]*\})/)?.[1] ?? "";
    expect(rule).toMatch(/\[type="date"\]/);
    expect(rule).toMatch(/\[type="time"\]/);
    expect(rule).toMatch(/appearance: none/);
  });

  it("no text is smaller than 11px", () => {
    const tiny = files.filter(
      // The numbers on the drawn weight plates
      ([file, code]) => !file.endsWith("PlateCalculatorDialog.tsx") && /text-\[(?:[0-9]|10)px\]/.test(code),
    );
    expect(tiny.map(([file]) => file)).toEqual([]);
  });

  it("says things in plain words", () => {
    const words = /IndexedDB<|data\/[a-z-]+\.json|TipTap entries|OAuth|Bento |command palette/i;
    const shown = (code: string) => code.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    expect(files.filter(([, code]) => words.test(shown(code))).map(([file]) => file)).toEqual([]);
  });
});

describe("loading code later", () => {
  // Vite treats a call chained onto import() as part of the download, so when that
  // call fails the app thinks it's outdated and reloads itself
  it("doesn't run the loaded code in the same chain as import()", () => {
    const chained = /\bimport\([^)]*\)\s*\.then\(\s*\(?(\w+)\)?\s*=>\s*\1\.\w+\(/;
    expect(files.filter(([, code]) => chained.test(code)).map(([file]) => file)).toEqual([]);
  });
});
