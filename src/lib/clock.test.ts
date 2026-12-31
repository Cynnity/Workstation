import { describe, expect, it } from "vitest";
import { elapsedAt, secondsUntil } from "./clock";

describe("clock", () => {
  it("counts whole seconds up to a deadline and never goes below zero", () => {
    expect(secondsUntil(10_000, 0)).toBe(10);
    expect(secondsUntil(10_000, 9_001)).toBe(1);
    expect(secondsUntil(10_000, 10_000)).toBe(0);
    expect(secondsUntil(10_000, 99_000)).toBe(0);
    expect(secondsUntil(null, 5_000)).toBe(0);
  });

  it("adds the time since a workout was resumed", () => {
    expect(elapsedAt({ elapsedSeconds: 60, runningSince: 1_000 }, 6_900)).toBe(65);
  });

  it("stands still while a workout is paused", () => {
    expect(elapsedAt({ elapsedSeconds: 60, runningSince: null }, 6_900)).toBe(60);
  });

  it("doesn't run backwards when the device's clock is changed", () => {
    expect(elapsedAt({ elapsedSeconds: 60, runningSince: 9_000 }, 1_000)).toBe(60);
  });
});
