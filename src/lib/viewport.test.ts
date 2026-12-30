import { describe, expect, it } from "vitest";
import { keyboardCover } from "./viewport";

describe("keyboard on a phone", () => {
  const page = 844;
  const seen = (height: number, offsetTop = 0, scale = 1) => ({ height, offsetTop, scale });

  it("knows how much of the page it covers", () => {
    expect(keyboardCover(page, seen(508), true)).toBe(336);
    // The phone moved the page up to show the field
    expect(keyboardCover(page, seen(508, 100), true)).toBe(236);
    expect(keyboardCover(page, seen(508, 400), true)).toBe(0);
  });

  it("isn't fooled by toolbars, zoom or a page left pushed up", () => {
    expect(keyboardCover(page, seen(844), true)).toBeNull();
    expect(keyboardCover(page, seen(790), true)).toBeNull();
    expect(keyboardCover(page, seen(422, 0, 2), true)).toBeNull();
    expect(keyboardCover(page, seen(820, 24), false)).toBeNull();
    expect(keyboardCover(page, seen(508), false)).toBeNull();
  });
});
