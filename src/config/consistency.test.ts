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
});
