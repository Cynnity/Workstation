import { describe, expect, it } from "vitest";
import { formatDateRange, formatDay } from "./when";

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

describe("formatDateRange", () => {
  it("names the year only when it isn't this one", () => {
    expect(formatDateRange("2027-01-11", "2027-02-03", "2027-01-01")).toBe("Jan 11 to Feb 3");
    expect(formatDateRange("2028-03-04", "2028-03-09", "2027-01-01")).toBe("Mar 4 to Mar 9, 2028");
    expect(formatDateRange("2027-03-04", "2027-03-04", "2027-01-01")).toBe("Mar 4");
  });
});
