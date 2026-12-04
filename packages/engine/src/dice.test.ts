/**
 * The boss's dice (our rule, not in the original game): roll as often as you dare before the
 * first card, cash in the pot as damage past the shields, or bust and face stronger attacks.
 */
import { describe, expect, it } from "vitest";
import type { BossDefinition } from "./definitions";
import type { Command } from "./messages";
import { nextInt, seedRng, type RngState } from "./rng";
import type { DiceState, GameState } from "./state";
import {
  bossWith,
  CARD,
  eventsOfType,
  fightInActionPhase,
  pass,
  play,
  rejectionOf,
  run,
  toNextRound,
} from "./testing/fixtures";

const gambler: BossDefinition = bossWith({
  abilities: [{ name: "Dice", when: { on: "roundStart", from: 2 }, then: [{ do: "offerDice" }] }],
});
const roll: Command = { type: "rollDice" };
const cashIn: Command = { type: "cashInDice" };
const OFFERED: DiceState = { pot: 0, rolls: 0, open: true, lastFace: null, bust: false, cashed: 0 };

/** Round 2's Action phase, hero-1 to act, nothing played yet. */
function round2(boss = gambler) {
  return toNextRound(fightInActionPhase(boss).state);
}

/** Random numbers whose next die roll shows `face`. */
function rngRolling(face: number): RngState {
  for (let seed = 0; seed < 1000; seed++) {
    const rng = seedRng(seed);
    if (nextInt(rng, 1, 6)[0] === face) return rng;
  }
  throw new Error(`no seed rolls a ${face}`);
}

/** Round 2 with the dice in this state and the next roll showing `face`. */
function table(face: number, dice: Partial<DiceState> = {}, boss: Partial<GameState["boss"]> = {}) {
  const state = round2().state;
  return {
    ...state,
    rng: rngRolling(face),
    boss: { ...state.boss, ...boss, dice: { ...OFFERED, ...dice } },
  };
}

describe("the boss's dice", () => {
  it("are offered at the start of the round with an empty pot", () => {
    const { state, events } = round2();
    expect(eventsOfType(events, "diceOffered")).toHaveLength(1);
    expect(state.boss.dice).toEqual(OFFERED);
  });

  it("are gone when the next round starts without an offer", () => {
    const once = bossWith({
      abilities: [
        { name: "Dice", when: { on: "roundStart", round: 2 }, then: [{ do: "offerDice" }] },
      ],
    });
    expect(toNextRound(round2(once).state).state.boss.dice).toBeNull();
  });

  it("the first good roll adds 2 to the pot and costs no action", () => {
    const before = table(2);
    const after = run(before, roll);
    expect(eventsOfType(after.events, "diceRolled")).toEqual([
      { type: "diceRolled", heroId: "hero-1", face: 2, bust: false, pot: 2, lost: 0 },
    ]);
    expect(after.state.boss.dice).toMatchObject({ pot: 2, rolls: 1, open: true, lastFace: 2 });
    expect(after.state.heroes[0]?.actionsLeft).toBe(before.heroes[0]?.actionsLeft);
    expect(after.state.prompt).toEqual(before.prompt);
  });

  it("the first roll busts on a 1 only, the third on 3 or lower", () => {
    expect(run(table(1), roll).state.boss.dice?.bust).toBe(true);
    expect(run(table(3, { rolls: 2, pot: 4 }), roll).state.boss.dice?.bust).toBe(true);
    expect(run(table(4, { rolls: 2, pot: 5 }), roll).state.boss.dice).toMatchObject({
      pot: 9,
      rolls: 3,
      bust: false,
    });
  });

  it("a bust loses the pot, closes the dice and makes every attack 2 stronger", () => {
    const before = table(2, { rolls: 2, pot: 4 });
    const after = run(before, roll);
    expect(after.state.boss.dice).toMatchObject({ pot: 0, open: false, bust: true, lastFace: 2 });
    expect(eventsOfType(after.events, "diceRolled")[0]).toMatchObject({ bust: true, lost: 4 });
    for (const hero of before.heroes) {
      const planned = before.plannedAttacks[hero.id]?.value ?? 0;
      expect(after.state.plannedAttacks[hero.id]?.value).toBe(planned > 0 ? planned + 2 : 0);
    }
    expect(after.state.boss.life).toBe(before.boss.life);
    expect(rejectionOf(after.state, roll)).toBe("noDice");
    expect(rejectionOf(after.state, cashIn)).toBe("noDice");
  });

  it("cashing in deals the pot to the boss past its shields and closes the dice", () => {
    const before = table(6, { rolls: 2, pot: 4 }, { shields: { melee: 9, ranged: 9, magic: 9 } });
    const after = run(before, cashIn);
    expect(after.state.boss.life).toBe(before.boss.life - 4);
    expect(eventsOfType(after.events, "diceCashed")).toEqual([{ type: "diceCashed", amount: 4 }]);
    expect(after.state.boss.dice).toMatchObject({ pot: 0, open: false, bust: false, cashed: 4 });
    expect(rejectionOf(after.state, roll)).toBe("noDice");
  });

  it("refuses to cash in an empty pot", () => {
    expect(rejectionOf(table(6), cashIn)).toBe("noDice");
  });

  it("the first card of the round cashes the pot in by itself, once", () => {
    const before = table(6, { pot: 6, rolls: 3 });
    const first = run(before, play(CARD.drawAll1));
    expect(first.state.boss.life).toBe(before.boss.life - 6);
    expect(first.state.boss.dice?.open).toBe(false);
    const second = run(first.state, play(CARD.drawAll1));
    expect(eventsOfType(second.events, "diceCashed")).toEqual([]);
    expect(second.state.boss.life).toBe(first.state.boss.life);
  });

  it("passing closes the dice too, and nobody can roll afterwards", () => {
    const after = run(table(6), pass);
    expect(after.state.boss.dice?.open).toBe(false);
    expect(eventsOfType(after.events, "diceCashed")).toEqual([]);
    expect(rejectionOf(after.state, roll)).toBe("noDice");
  });

  it("every good roll adds 1 more than the last: 2, 3, 4, 5, 6", () => {
    let state: GameState = table(6);
    const pots: number[] = [];
    for (let n = 0; n < 5; n++) {
      state = run({ ...state, rng: rngRolling(6) }, roll).state;
      pots.push(state.boss.dice?.pot ?? -1);
    }
    expect(pots).toEqual([2, 5, 9, 14, 20]);
  });

  it("stops after five good rolls: the sixth would bust on every face", () => {
    expect(rejectionOf(table(6, { rolls: 5, pot: 10 }), roll)).toBe("noDice");
  });

  it("a pot that kills the boss wins the fight", () => {
    const after = run(table(6, { pot: 4, rolls: 2 }, { life: 3 }), cashIn);
    expect(after.state.status).toBe("won");
    expect(after.state.boss.life).toBe(0);
  });

  it("enraged, a good roll is worth double and a bust adds 4", () => {
    const good = run(table(6, {}, { enraged: true }), roll);
    expect(good.state.boss.dice?.pot).toBe(4);
    const before = table(1, {}, { enraged: true });
    const bust = run(before, roll);
    const strengthened = eventsOfType(bust.events, "attackStrengthened");
    expect(strengthened.length).toBeGreaterThan(0);
    for (const event of strengthened) expect(event.by).toBe(4);
  });

  it("is refused when the boss offered no dice", () => {
    expect(rejectionOf(fightInActionPhase().state, roll)).toBe("noDice");
  });
});
