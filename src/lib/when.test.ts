import { describe, expect, it } from "vitest";
import { formatDay } from "./when";

describe("formatDay", () => {
  it("names the days close by", () => {
    expect(formatDay("2026-12-30", "2026-12-30")).toBe("Today");
    expect(formatDay("2026-12-29", "2026-12-30")).toBe("Yesterday");
  });

  it("shows the year only when it's another one", () => {
    expect(formatDay("2026-12-01", "2026-12-30")).not.toContain("2026");
    expect(formatDay("2025-12-28", "2026-12-30")).toContain("2025");
  });
});
