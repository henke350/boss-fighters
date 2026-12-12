/**
 * A boss that splits in two at 0 life (our rule, see laststand.ts): two halves with a life of
 * their own, hit where the players aim, sharing out a sticky boss's swallowed cards.
 */
import { describe, expect, it } from "vitest";
import type { BossDefinition } from "./definitions";
import type { Command } from "./messages";
import { nextInt, seedRng, type RngState } from "./rng";
import type { GameState } from "./state";
import {
  bossWith,
  CARD,
  eventsOfType,
  fightInActionPhase,
  play,
  rejectionOf,
  run,
  toNextRound,
} from "./testing/fixtures";

/** Two heroes: two halves of 6 life; 4 damage in a round shakes a half. */
const cube: BossDefinition = bossWith({
  sticky: { faces: 2, enragedFaces: 3, shakeAt: 8, holdRounds: 2 },
  lastStand: { kind: "split", lifePerHero: 3 },
  abilities: [
    { name: "Stamp", when: { on: "roundStart" }, then: [{ do: "message", text: "Stamp!" }] },
  ],
});
const HALF = { life: 6, startingLife: 6, damageThisRound: 0, shaken: false };
const aim = (half: number): Command => ({ type: "aimAt", half });

/** Random numbers whose next die roll shows `face`. */
function rngRolling(face: number): RngState {
  for (let seed = 0; seed < 1000; seed++) {
    const rng = seedRng(seed);
    if (nextInt(rng, 1, 6)[0] === face) return rng;
  }
  throw new Error(`no seed rolls a ${face}`);
}

/** One hit from 0 life, with three cards and a hero inside. */
function full(boss: BossDefinition = cube): GameState {
  const state = fightInActionPhase(boss).state;
  return {
    ...state,
    boss: {
      ...state.boss,
      life: 2,
      cube: {
        swallowed: [
          { heroId: "hero-1", cardId: 1, round: 1 },
          { heroId: "hero-2", cardId: 2, round: 1 },
          { heroId: "hero-1", cardId: 3, round: 1 },
        ],
        shaken: false,
        lastRoll: null,
        rolls: 0,
        engulfed: { heroId: "hero-2", damage: 3, needed: 10, dealt: 0 },
      },
    },
  };
}

/** The killing blow is ranged, so no sticky die is rolled for it. */
const split = () => run(full(), play(CARD.rangedAttack4));

describe("a boss that splits in two", () => {
  it("bursts into two halves, shares out its cards and lets a swallowed hero go", () => {
    const { state, events } = split();
    expect(state.status).toBe("fighting");
    expect(state.boss.lastStand).toMatchObject({ kind: "split", halves: [HALF, HALF], aim: 0 });
    expect(state.boss.shields).toBeNull();
    expect(state.boss.cube?.swallowed.map((held) => held.half)).toEqual([0, 1, 0]);
    expect(state.boss.cube?.engulfed).toBeNull();
    expect(eventsOfType(events, "bossSplit")).toEqual([{ type: "bossSplit", life: 6 }]);
    expect(eventsOfType(events, "heroFreed")).toEqual([{ type: "heroFreed", heroId: "hero-2" }]);
  });

  it("gives each half the boss's life scaling for the chosen difficulty", () => {
    const scaled = { ...cube, life: { ...cube.life, difficulty: { base: 0.5, perLevel: 0.25 } } };
    const { state } = run(full(scaled), play(CARD.rangedAttack4));
    // 3 per hero × 2 heroes × 0.5 (level 0) = 3.
    expect(state.boss.lastStand).toMatchObject({ halves: [{ life: 3 }, { life: 3 }] });
  });

  it("is hit where the players aim, and a shaken half gives its cards back", () => {
    const aimed = run(split().state, aim(1), play(CARD.rangedAttack4));
    expect(eventsOfType(aimed.events, "aimChanged")).toEqual([{ type: "aimChanged", half: 1 }]);
    expect(aimed.state.boss.lastStand).toMatchObject({
      halves: [HALF, { life: 2, shaken: true }],
    });
    expect(eventsOfType(aimed.events, "halfShaken")).toEqual([{ type: "halfShaken", half: 1 }]);
    expect(eventsOfType(aimed.events, "cardsReleased")).toEqual([
      { type: "cardsReleased", cards: [{ heroId: "hero-2", cardId: 2 }], reason: "shaken" },
    ]);
  });

  it("is won when both halves are destroyed; a destroyed half returns its cards", () => {
    const one = run(split().state, play(CARD.rangedAttack4), play(CARD.rangedAttack4));
    expect(eventsOfType(one.events, "halfDestroyed")).toEqual([{ type: "halfDestroyed", half: 0 }]);
    expect(one.state.boss.lastStand).toMatchObject({ aim: 1, halves: [{ life: 0 }, HALF] });
    expect(one.state.boss.cube?.swallowed.map((held) => held.cardId)).toEqual([2]);
    expect(one.state.status).toBe("fighting");
    expect(rejectionOf(one.state, aim(0))).toBe("wrongTime");

    const two = run(one.state, play(CARD.rangedAttack4), play(CARD.rangedAttack4));
    expect(two.state.status).toBe("won");
    expect(two.state.boss.cube?.swallowed).toEqual([]);
  });

  it("can still swallow a melee card, into the half that was hit", () => {
    const state = run(split().state, aim(1)).state;
    const { state: after } = run({ ...state, rng: rngRolling(1) }, play(CARD.meleeAttack3));
    expect(after.boss.cube?.lastRoll).toMatchObject({ face: 1, stuck: true });
    expect(after.boss.cube?.swallowed.at(-1)).toMatchObject({ cardId: CARD.meleeAttack3, half: 1 });
  });

  it("keeps attacking but stops its abilities, and can't be aimed at before it splits", () => {
    expect(rejectionOf(full(), aim(1))).toBe("wrongTime");
    const next = toNextRound(split().state);
    expect(eventsOfType(next.events, "attackPlanned")).toHaveLength(2);
    expect(eventsOfType(next.events, "abilityTriggered")).toHaveLength(0);
    expect(eventsOfType(next.events, "shieldsRaised")).toHaveLength(0);
  });
});
