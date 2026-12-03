import { describe, expect, it } from "vitest";
import { scaleValue } from "./abilities";
import { createGame } from "./game";
import type { FightRules } from "./state";
import {
  addDwarfWarrior,
  addHalflingMage,
  bossWith,
  CARDS,
  rejectionOf,
  run,
} from "./testing/fixtures";

/** A boss with 21 life for two heroes, a 4-damage attack, and plain difficulty scaling. */
const BOSS = bossWith({
  life: { base: 5, perHero: 8 },
  attacks: [{ name: "Jab", value: 4 }],
  difficulty: { base: 1, perLevel: 0 },
});

function seated() {
  return run(
    createGame({ boss: BOSS, cards: CARDS, seed: "test" }),
    addDwarfWarrior,
    addHalflingMage,
  ).state;
}

function started(bossStrength?: number, rules: Partial<FightRules> = {}) {
  return run(seated(), { type: "startFight", rules, ...(bossStrength ? { bossStrength } : {}) })
    .state;
}

describe("boss strength (our rule: a campaign makes later bosses tougher)", () => {
  it("is 1 unless the fight asks for more, and then changes nothing", () => {
    const state = started();
    expect(state.bossStrength).toBe(1);
    expect(state.boss.startingLife).toBe(21);
    expect(Object.values(state.plannedAttacks).map((attack) => attack.value)).toEqual([4, 4]);
  });

  it("multiplies the boss's life, rounded", () => {
    // 21 × 1.5 = 31.5
    expect(started(1.5).boss.startingLife).toBe(32);
  });

  it("is applied before the Glass Boss challenge halves the life", () => {
    expect(started(1.5, { challenge: "glassBoss" }).boss.startingLife).toBe(16);
  });

  it("multiplies what the difficulty factor scales", () => {
    const state = started(1.5);
    expect(state.bossStrength).toBe(1.5);
    // Glass Boss aside, a 4-damage attack becomes 6.
    expect(Object.values(state.plannedAttacks).map((attack) => attack.value)).toEqual([6, 6]);
    expect(scaleValue(BOSS, 0, 4, 1.5)).toBe(6);
    expect(scaleValue(BOSS, 0, 4)).toBe(4);
  });

  it("must be a number above 0", () => {
    for (const bossStrength of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(rejectionOf(seated(), { type: "startFight", bossStrength })).toBe("badStrength");
    }
  });
});
