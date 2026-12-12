/**
 * Uneven difficulty steps: two full steps, then a smaller one to Insane, in the proportions of
 * the original app's difficulty values 0.2, 0.7, 1.2, 1.5 (docs/ANALYSIS.md §5.6).
 */
import { describe, expect, it } from "vitest";
import { lifeFactor, scaleValue } from "./abilities";
import { DIFFICULTY_STEPS } from "./definitions";
import { bossWith } from "./testing/fixtures";

describe("uneven difficulty steps", () => {
  it("count 0, 1 and 2 steps, then 2.6 for Insane", () => {
    expect(DIFFICULTY_STEPS).toEqual([0, 1, 2, 2.6]);
  });

  it("scale attacks and shields by step, not by level", () => {
    const boss = bossWith({ difficulty: { base: 1, perLevel: 0.5 } });
    // 10 × (1 + steps × 0.5): 10, 15, 20, 23.
    expect(([0, 1, 2, 3] as const).map((level) => scaleValue(boss, level, 10))).toEqual([
      10, 15, 20, 23,
    ]);
  });

  it("scale boss life by step too", () => {
    const boss = bossWith({
      life: { base: 10, difficulty: { base: 0.9, perLevel: 0.1 } },
    });
    expect(([0, 1, 2, 3] as const).map((level) => lifeFactor(boss, level))).toEqual([
      0.9, 1, 1.1, 1.16,
    ]);
  });
});
