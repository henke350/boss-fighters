/**
 * Enrage as in the original app (docs/ANALYSIS.md §5.6): from the enrage round on, every attack
 * gets a bonus that grows each round the boss stays enraged, added before the difficulty
 * multiplier, so harder levels make it bigger too.
 */
import { describe, expect, it } from "vitest";
import { previewAttacks } from "./preview";
import type { GameState } from "./state";
import { bossWith, fightInActionPhase, toNextRound } from "./testing/fixtures";

const attackOf = (state: GameState) => state.plannedAttacks["hero-1"]?.value;

describe("enrage", () => {
  it("adds its bonus before the difficulty multiplier", () => {
    const boss = bossWith({
      attacks: [{ name: "Slam", value: 4 }],
      difficulty: { base: 1.5, perLevel: 0 },
      enrage: { round: 1, attackBonus: 2 },
    });
    // (4 + 2) × 1.5 = 9, not 4 × 1.5 + 2 = 8.
    expect(attackOf(fightInActionPhase(boss).state)).toBe(9);
  });

  it("grows by its growth for every round the boss has been enraged", () => {
    const boss = bossWith({
      attacks: [{ name: "Slam", value: 4 }],
      enrage: { round: 1, attackBonus: 2, growth: 1 },
    });
    let state = fightInActionPhase(boss).state;
    const values = [attackOf(state)];
    for (let round = 2; round <= 3; round++) {
      state = toNextRound(state).state;
      values.push(attackOf(state));
    }
    expect(values).toEqual([6, 7, 8]);
  });

  it("stays the same every round without growth", () => {
    const boss = bossWith({
      attacks: [{ name: "Slam", value: 4 }],
      enrage: { round: 1, attackBonus: 2 },
    });
    const state = fightInActionPhase(boss).state;
    expect([attackOf(state), attackOf(toNextRound(state).state)]).toEqual([6, 6]);
  });

  it("previews next round's grown attack", () => {
    // Four copies, so two heroes still have cards left to preview after round 1.
    const boss = bossWith({
      attacks: [{ name: "Slam", value: 4, copies: 4 }],
      enrage: { round: 1, attackBonus: 2, growth: 1 },
    });
    const state = fightInActionPhase(boss).state;
    expect(previewAttacks(state)["hero-1"]?.value).toBe(7);
    expect(attackOf(toNextRound(state).state)).toBe(7);
  });

  it("starts counting growth from the round it enrages", () => {
    const boss = bossWith({
      attacks: [{ name: "Slam", value: 4 }],
      enrage: { round: 2, attackBonus: 2, growth: 1 },
    });
    let state = fightInActionPhase(boss).state;
    expect(attackOf(state)).toBe(4);
    state = toNextRound(state).state;
    expect(state.boss.enragedRound).toBe(2);
    expect(attackOf(state)).toBe(6);
  });
});
