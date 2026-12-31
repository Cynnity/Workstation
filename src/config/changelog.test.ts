import { describe, expect, it } from "vitest";
import pkg from "../../package.json";
import { APP_VERSION, RELEASES } from "./changelog";

const number = (version: string) =>
  version.split(".").reduce((sum, part) => sum * 1000 + Number(part), 0);

describe("changelog", () => {
  it("has the version from package.json at the top", () => {
    expect(APP_VERSION).toBe(pkg.version);
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("goes from newest to oldest", () => {
    const versions = RELEASES.flatMap((r) => (r.version ? [number(r.version)] : []));
    expect(versions).toEqual([...new Set(versions)].sort((a, b) => b - a));
    const dates = RELEASES.map((r) => r.date);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it("says something in every entry", () => {
    for (const r of RELEASES) {
      expect(r.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(r.title && r.changes.length).toBeTruthy();
    }
  });
});
