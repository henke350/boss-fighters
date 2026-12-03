import { describe, expect, it } from "vitest";
import { nextFloat, nextInt, seedRng, shuffle } from "./rng";

describe("seeded RNG", () => {
  it("gives the same sequence for the same seed", () => {
    const run = (seed: string) => {
      let s = seedRng(seed);
      const out: number[] = [];
      for (let i = 0; i < 5; i++) {
        let v: number;
        [v, s] = nextFloat(s);
        out.push(v);
      }
      return out;
    };
    expect(run("fight-1")).toEqual(run("fight-1"));
    expect(run("fight-1")).not.toEqual(run("fight-2"));
  });

  it("nextFloat stays in [0, 1)", () => {
    let s = seedRng(1);
    for (let i = 0; i < 10_000; i++) {
      let v: number;
      [v, s] = nextFloat(s);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it("nextInt covers 1..3 with roughly equal chances (Meteor Shower, rulebook p. 11)", () => {
    let s = seedRng("meteor");
    const counts = { 1: 0, 2: 0, 3: 0 } as Record<number, number>;
    const n = 30_000;
    for (let i = 0; i < n; i++) {
      let v: number;
      [v, s] = nextInt(s, 1, 3);
      counts[v] = (counts[v] ?? 0) + 1;
    }
    expect(Object.keys(counts).map(Number).sort()).toEqual([1, 2, 3]);
    for (const c of Object.values(counts)) {
      expect(c / n).toBeGreaterThan(0.31);
      expect(c / n).toBeLessThan(0.36);
    }
  });

  it("nextInt rejects an empty range", () => {
    expect(() => nextInt(seedRng(1), 3, 2)).toThrow(RangeError);
  });

  it("shuffle returns a permutation and leaves the input untouched", () => {
    const deck = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const [shuffled] = shuffle(seedRng("deck"), deck);
    expect(deck).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect([...shuffled].sort((a, b) => a - b)).toEqual(deck);
    expect(shuffled).not.toEqual(deck);
  });
});
