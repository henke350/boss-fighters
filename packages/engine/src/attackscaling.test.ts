/**
 * Difficulty scaling per attack, as in the original app (docs/ANALYSIS.md §5.6,
 * `RuntimeBossAttack.ScaleDifficulty`): every attack carries its own `_scaleBase` /
 * `_scaleDifficultyFactor`. An attack with its own scaling uses it instead of the boss's; an
 * attack without one uses the boss's scaling.
 */
import { describe, expect, it } from "vitest";
import { createGame } from "./game";
import type { BossDefinition } from "./definitions";
import { previewAttacks } from "./preview";
import type { GameState } from "./state";
import {
  addDwarfWarrior,
  addHalflingMage,
  bossWith,
  CARDS,
  fightInActionPhase,
  run,
} from "./testing/fixtures";

const attackOf = (state: GameState) => state.plannedAttacks["hero-1"]?.value;

function insaneFight(boss: BossDefinition) {
  const game = createGame({ boss, cards: CARDS, seed: "test" });
  return run(
    game,
    addDwarfWarrior,
    addHalflingMage,
    { type: "startFight", difficulty: 3 },
    { type: "chooseStartingHero", heroId: "hero-1" },
  ).state;
}

describe("difficulty scaling per attack", () => {
  it("scales an attack with its own scaling instead of the boss's", () => {
    const boss = bossWith({
      attacks: [{ name: "Mend", value: 4, difficulty: { base: 1, perLevel: 0 } }],
      difficulty: { base: 1, perLevel: 0.5 },
    });
    // Same on every level: 4 at Insane, not 4 × (1 + 2.6 × 0.5) = 9.
    expect(attackOf(insaneFight(boss))).toBe(4);
  });

  it("uses an attack's own factor, not only its absence of one", () => {
    const boss = bossWith({
      attacks: [{ name: "Smash", value: 4, difficulty: { base: 1, perLevel: 1 } }],
      difficulty: { base: 1, perLevel: 0.5 },
    });
    // 4 × (1 + 2.6 × 1) = 14.4, rounded 14.
    expect(attackOf(insaneFight(boss))).toBe(14);
  });

  it("scales an attack without its own scaling with the boss's", () => {
    const boss = bossWith({
      attacks: [{ name: "Slam", value: 4 }],
      difficulty: { base: 1, perLevel: 0.5 },
    });
    expect(attackOf(insaneFight(boss))).toBe(9);
  });

  it("scales an attack with its own scaling even when the boss has none", () => {
    const boss = bossWith({
      attacks: [{ name: "Slam", value: 4, difficulty: { base: 1.5, perLevel: 0 } }],
    });
    expect(attackOf(fightInActionPhase(boss).state)).toBe(6);
  });

  it("previews next round's attack with its own scaling", () => {
    // Four copies, so both heroes still have cards left to preview after round 1.
    const boss = bossWith({
      attacks: [{ name: "Mend", value: 4, copies: 4, difficulty: { base: 1, perLevel: 0 } }],
      difficulty: { base: 2, perLevel: 0 },
    });
    expect(previewAttacks(fightInActionPhase(boss).state)["hero-1"]?.value).toBe(4);
  });

  it("adds the enrage bonus before the attack's own multiplier", () => {
    const boss = bossWith({
      attacks: [{ name: "Slam", value: 4, difficulty: { base: 1.5, perLevel: 0 } }],
      difficulty: { base: 2, perLevel: 0 },
      enrage: { round: 1, attackBonus: 2 },
    });
    // (4 + 2) × 1.5 = 9, not the boss's (4 + 2) × 2 = 12.
    expect(attackOf(fightInActionPhase(boss).state)).toBe(9);
  });
});
