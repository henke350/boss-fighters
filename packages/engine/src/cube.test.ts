/**
 * The sticky boss (our rule, not in the original game): melee cards may stay inside it, enough
 * damage in a round shakes them loose, cards left too long dissolve, and it can swallow a hero.
 */
import { describe, expect, it } from "vitest";
import type { BossDefinition } from "./definitions";
import { nextInt, seedRng, type RngState } from "./rng";
import type { CubeState, GameState } from "./state";
import {
  bossWith,
  CARD,
  eventsOfType,
  fightInActionPhase,
  passUntilAttackPhase,
  play,
  run,
  toNextRound,
} from "./testing/fixtures";

const sticky = { faces: 2, enragedFaces: 3, shakeAt: 8, shakeAtPerExtraHero: 3, holdRounds: 2 };
const cube: BossDefinition = bossWith({ life: { base: 60 }, sticky });
const EMPTY: CubeState = { swallowed: [], shaken: false, lastRoll: null, rolls: 0, engulfed: null };

/** Random numbers whose next die roll shows `face`. */
function rngRolling(face: number): RngState {
  for (let seed = 0; seed < 1000; seed++) {
    const rng = seedRng(seed);
    if (nextInt(rng, 1, 6)[0] === face) return rng;
  }
  throw new Error(`no seed rolls a ${face}`);
}

/** Round 1, hero-1 to act, the next die showing `face`. */
function table(face: number, boss: Partial<GameState["boss"]> = {}, def = cube): GameState {
  const state = fightInActionPhase(def).state;
  return { ...state, rng: rngRolling(face), boss: { ...state.boss, ...boss } };
}

describe("sticky boss: melee cards", () => {
  it("starts the fight holding nothing", () => {
    expect(fightInActionPhase(cube).state.boss.cube).toEqual(EMPTY);
    expect(fightInActionPhase().state.boss.cube).toBeNull();
  });

  it("a melee card that rolls low deals its damage and stays inside", () => {
    const before = table(2);
    const after = run(before, play(CARD.meleeAttack3));
    expect(after.state.boss.life).toBe(before.boss.life - 3);
    expect(eventsOfType(after.events, "stickyRolled")).toEqual([
      { type: "stickyRolled", heroId: "hero-1", cardId: CARD.meleeAttack3, face: 2, stuck: true },
    ]);
    expect(after.state.boss.cube?.swallowed).toEqual([
      { heroId: "hero-1", cardId: CARD.meleeAttack3, round: 1 },
    ]);
  });

  it("a melee card that rolls high comes back as usual", () => {
    const after = run(table(3), play(CARD.meleeAttack3));
    expect(eventsOfType(after.events, "stickyRolled")[0]).toMatchObject({ face: 3, stuck: false });
    expect(after.state.boss.cube?.swallowed).toEqual([]);
    expect(after.state.boss.cube?.lastRoll).toMatchObject({ face: 3, stuck: false });
  });

  it("ranged and magic cards are never rolled for", () => {
    const after = run(table(1), play(CARD.rangedAttack4));
    expect(eventsOfType(after.events, "stickyRolled")).toEqual([]);
    expect(after.state.boss.cube?.swallowed).toEqual([]);
  });

  it("enraged, it sticks on a 3 as well", () => {
    const after = run(table(3, { enraged: true }), play(CARD.meleeAttack3));
    expect(after.state.boss.cube?.swallowed).toHaveLength(1);
  });

  it("another boss never rolls", () => {
    const after = run(table(1, {}, bossWith()), play(CARD.meleeAttack3));
    expect(eventsOfType(after.events, "stickyRolled")).toEqual([]);
  });
});

describe("sticky boss: getting cards back", () => {
  const held = { heroId: "hero-2", cardId: CARD.meleeSupport3, round: 1 };

  it("8 damage in one round shakes every card loose, and it can't grip again that round", () => {
    let state: GameState = table(6, { cube: { ...EMPTY, swallowed: [held] } });
    // Club 3 + arrows 4 = 7: not yet.
    state = run(state, play(CARD.meleeAttack3)).state;
    const second = run(state, play(CARD.rangedAttack4));
    expect(eventsOfType(second.events, "cubeShaken")).toEqual([]);
    state = { ...second.state, rng: rngRolling(1) };
    const third = run(state, play(CARD.meleeAttack3));
    expect(eventsOfType(third.events, "cubeShaken")).toHaveLength(1);
    expect(eventsOfType(third.events, "cardsReleased")).toEqual([
      {
        type: "cardsReleased",
        cards: [{ heroId: "hero-2", cardId: CARD.meleeSupport3 }],
        reason: "shaken",
      },
    ]);
    // The card that shook it rolled a 1, but a shaken cube holds nothing.
    expect(eventsOfType(third.events, "stickyRolled")).toEqual([]);
    expect(third.state.boss.cube).toMatchObject({ swallowed: [], shaken: true });
  });

  it("the shake is over when the next round starts", () => {
    const state = table(6, { cube: { ...EMPTY, shaken: true } });
    expect(toNextRound(state).state.boss.cube?.shaken).toBe(false);
  });

  it("needs 3 more damage per hero above two", () => {
    const three = fightInActionPhase(cube, [
      { type: "addHero", name: "Kim", heroCardId: CARD.troll, classCardId: CARD.rogue },
    ]).state;
    let state: GameState = {
      ...three,
      boss: { ...three.boss, cube: { ...EMPTY, swallowed: [held] } },
    };
    for (const card of [CARD.rangedAttack4, CARD.rangedAttack4]) {
      state = run(state, play(card)).state;
    }
    // 8 dealt: enough for two heroes, not for three (11).
    expect(state.boss.cube?.swallowed).toHaveLength(1);
  });

  it("a card dissolves after two full rounds inside", () => {
    let state: GameState = table(6, { cube: { ...EMPTY, swallowed: [held] } });
    const round2 = toNextRound(state);
    const round3 = toNextRound(round2.state);
    expect(round3.state.boss.cube?.swallowed).toEqual([held]);
    expect(eventsOfType(round3.events, "cardDissolved")).toEqual([]);
    const round4 = toNextRound(round3.state);
    expect(eventsOfType(round4.events, "cardDissolved")).toEqual([
      { type: "cardDissolved", heroId: "hero-2", cardId: CARD.meleeSupport3 },
    ]);
    state = round4.state;
    expect(state.boss.cube?.swallowed).toEqual([]);
  });

  it("everything still inside comes back when the boss dies", () => {
    const state = table(6, { life: 3, cube: { ...EMPTY, swallowed: [held] } });
    const after = run(state, play(CARD.rangedAttack4));
    expect(after.state.status).toBe("won");
    expect(eventsOfType(after.events, "cardsReleased")[0]).toMatchObject({ reason: "defeated" });
  });
});

describe("sticky boss: engulf", () => {
  const hungry: BossDefinition = bossWith({
    life: { base: 60 },
    sticky,
    abilities: [
      {
        name: "Engulf",
        when: { on: "roundStart", round: 2 },
        then: [{ do: "engulf", damage: 3, freeAt: 6 }],
      },
    ],
  });

  function swallowedHero() {
    return toNextRound(fightInActionPhase(hungry).state);
  }

  it("swallows one hero at the start of the round", () => {
    const { state, events } = swallowedHero();
    const [engulfed] = eventsOfType(events, "heroEngulfed");
    expect(["hero-1", "hero-2"]).toContain(engulfed?.heroId);
    expect(state.boss.cube?.engulfed).toEqual({
      heroId: engulfed?.heroId,
      damage: 3,
      needed: 6,
      dealt: 0,
    });
  });

  it("the hero inside takes the acid in the Attack phase while not freed", () => {
    const { state } = swallowedHero();
    const inside = state.boss.cube?.engulfed?.heroId;
    const attack = passUntilAttackPhase(state);
    expect(eventsOfType(attack.events, "engulfBurn")).toEqual([
      { type: "engulfBurn", heroId: inside, damage: 3 },
    ]);
    expect(attack.state.boss.cube?.engulfed).not.toBeNull();
  });

  it("6 damage to the boss frees the hero, and then there is no acid", () => {
    let state: GameState = { ...swallowedHero().state, rng: rngRolling(6) };
    state = run(state, play(CARD.rangedAttack4)).state;
    expect(state.boss.cube?.engulfed).toMatchObject({ dealt: 4 });
    const freed = run(state, play(CARD.rangedAttack4));
    expect(eventsOfType(freed.events, "heroFreed")).toHaveLength(1);
    expect(freed.state.boss.cube?.engulfed).toBeNull();
    const attack = passUntilAttackPhase(freed.state);
    expect(eventsOfType(attack.events, "engulfBurn")).toEqual([]);
  });
});

describe("shields that are written as 0", () => {
  it("stay 0 however big the group is", () => {
    const soft = bossWith({
      shields: { fromRound: 1, values: { melee: 0, ranged: 2, magic: 2 }, perExtraHero: 1 },
    });
    const three = fightInActionPhase(soft, [
      { type: "addHero", name: "Kim", heroCardId: CARD.troll, classCardId: CARD.rogue },
    ]).state;
    expect(three.boss.shields).toEqual({ melee: 0, ranged: 3, magic: 3 });
  });
});
