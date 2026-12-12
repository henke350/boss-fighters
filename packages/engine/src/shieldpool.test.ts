/**
 * Shields drawn from a pool (like the original app's `DrawNextShield`, docs/ANALYSIS.md §5.6):
 * a damage type written as a list draws one value per round from a shuffled deck of that list.
 * No value repeats until the deck is used up; then it reshuffles.
 */
import { describe, expect, it } from "vitest";
import type { GameState } from "./state";
import { bossWith, eventsOfType, fightInActionPhase, toNextRound } from "./testing/fixtures";

const POOLED = bossWith({
  shields: { fromRound: 1, values: { melee: [3, 5, 7], ranged: 4, magic: 0 } },
});

/** The shields of rounds 1 to `rounds`. */
function shieldsOver(rounds: number, boss = POOLED): GameState["boss"]["shields"][] {
  let state = fightInActionPhase(boss).state;
  const seen = [state.boss.shields];
  for (let round = 2; round <= rounds; round++) {
    state = toNextRound(state).state;
    seen.push(state.boss.shields);
  }
  return seen;
}

describe("shields drawn from a pool", () => {
  it("draws every value of the pool once before any repeats", () => {
    const melee = shieldsOver(3).map((shields) => shields?.melee);
    expect([...melee].sort()).toEqual([3, 5, 7]);
  });

  it("reshuffles the pool once every value has been drawn", () => {
    const melee = shieldsOver(6).map((shields) => shields?.melee);
    expect([...melee.slice(0, 3)].sort()).toEqual([3, 5, 7]);
    expect([...melee.slice(3)].sort()).toEqual([3, 5, 7]);
  });

  it("keeps a type written as one number the same every round", () => {
    const shields = shieldsOver(4);
    expect(shields.map((s) => s?.ranged)).toEqual([4, 4, 4, 4]);
    expect(shields.map((s) => s?.magic)).toEqual([0, 0, 0, 0]);
  });

  it("scales a drawn value like a written one", () => {
    const boss = bossWith({
      shields: { fromRound: 1, values: { melee: [4], ranged: 4, magic: 4 }, perExtraHero: 1 },
      difficulty: { base: 1.5, perLevel: 0 },
    });
    // (4 + 0 extra heroes) × 1.5 = 6, the same for the pool and the plain number.
    const [first] = shieldsOver(1, boss);
    expect(first).toEqual({ melee: 6, ranged: 6, magic: 6 });
  });

  it("announces the drawn values", () => {
    const { state, events } = fightInActionPhase(POOLED);
    expect(eventsOfType(events, "shieldsRaised")).toEqual([
      { type: "shieldsRaised", shields: state.boss.shields },
    ]);
    expect([3, 5, 7]).toContain(state.boss.shields?.melee);
  });

  it("varies the order between fights with different seeds", () => {
    const orders = new Set(
      ["a", "b", "c", "d", "e", "f"].map((seed) => {
        let state = fightInActionPhase(POOLED, [], seed).state;
        const melee = [state.boss.shields?.melee];
        state = toNextRound(state).state;
        melee.push(state.boss.shields?.melee);
        return melee.join(",");
      }),
    );
    expect(orders.size).toBeGreaterThan(1);
  });
});
