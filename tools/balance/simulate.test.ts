import { BUILT_IN_BOSSES } from "@bfc/content";
import { describe, expect, it } from "vitest";
import { simulateFight } from "./simulate";

const FIGHTS = 10;

describe("balance simulator", () => {
  it("plays the same fight again from the same seed", () => {
    const [boss] = BUILT_IN_BOSSES;
    if (!boss) throw new Error("no bosses");
    const setup = { boss, heroes: 3, difficulty: 1, seed: 7 } as const;
    expect(simulateFight(setup)).toEqual(simulateFight(setup));
  });

  it("every boss is beatable on Beginners, for the smallest and the largest group", () => {
    for (const boss of BUILT_IN_BOSSES) {
      for (const heroes of [2, 4]) {
        const results = Array.from({ length: FIGHTS }, (_, i) =>
          simulateFight({ boss, heroes, difficulty: 0, seed: i + 1 }),
        );
        const wins = results.filter((result) => result.won).length;
        expect(wins, `${boss.name}, ${heroes} heroes`).toBeGreaterThanOrEqual(7);
      }
    }
    // Many whole fights: well over the default 5 s when the machine is busy.
  }, 30_000);

  it("no boss falls before round 3, however big the group", () => {
    for (const boss of BUILT_IN_BOSSES) {
      const results = Array.from({ length: FIGHTS }, (_, i) =>
        simulateFight({ boss, heroes: 4, difficulty: 0, seed: i + 1 }),
      );
      const shortest = Math.min(...results.map((result) => result.rounds));
      expect(shortest, boss.name).toBeGreaterThanOrEqual(3);
    }
  }, 30_000);
});
