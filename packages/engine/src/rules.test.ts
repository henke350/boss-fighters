/**
 * Extra table rules picked before a fight (our rules, not in the original game): team combos,
 * arena events and challenges. Plus the preview of the boss's next attacks.
 */
import { describe, expect, it } from "vitest";
import type { BossDefinition } from "./definitions";
import { createGame } from "./game";
import type { Command } from "./messages";
import { previewAttacks } from "./preview";
import type { FightRules, GameState } from "./state";
import {
  addDwarfWarrior,
  addHalflingMage,
  bossWith,
  CARD,
  CARDS,
  eventsOfType,
  pass,
  play,
  rejectionOf,
  run,
  toNextRound,
} from "./testing/fixtures";

function fightWith(
  rules: Partial<FightRules>,
  boss: BossDefinition = bossWith({ shields: undefined }),
) {
  return run(
    createGame({ boss, cards: CARDS, seed: "rules" }),
    addDwarfWarrior,
    addHalflingMage,
    { type: "startFight", rules },
    { type: "chooseStartingHero", heroId: "hero-1" },
  );
}

describe("team combos", () => {
  it("add 1 when a different hero attacks with a type already used this round", () => {
    const { state, events } = run(
      fightWith({ teamCombos: true }).state,
      play(CARD.meleeAttack3),
      play(CARD.meleeAttack3),
    );
    expect(state.boss.life).toBe(30 - 3 - 4);
    expect(eventsOfType(events, "combo")).toEqual([
      { type: "combo", heroId: "hero-2", damageType: "melee", bonus: 1 },
    ]);
  });

  it("don't count the same hero twice, and are off by default", () => {
    const same = run(
      fightWith({ teamCombos: true }).state,
      play(CARD.meleeAttack3),
      pass,
      play(CARD.meleeAttack3),
    );
    expect(same.state.boss.life).toBe(24);
    const off = run(fightWith({}).state, play(CARD.meleeAttack3), play(CARD.meleeAttack3));
    expect(off.state.boss.life).toBe(24);
  });
});

describe("arena events", () => {
  it("bring one event per round from round 2, never the same twice in a row", () => {
    let state = fightWith({ arenaEvents: true }).state;
    expect(state.arena).toBeNull();
    const names: string[] = [];
    for (let round = 2; round <= 9; round++) {
      const next = toNextRound(state);
      state = next.state;
      expect(eventsOfType(next.events, "arenaEvent")).toHaveLength(1);
      names.push(state.arena?.name ?? "");
    }
    names.slice(1).forEach((name, i) => expect(name).not.toBe(names[i]));
  });

  it("change damage of a type, never below 0", () => {
    const fog: GameState = {
      ...fightWith({ arenaEvents: true }).state,
      arena: { name: "Fog", modifiers: { ranged: -1 }, heroDamage: 0 },
    };
    expect(run(fog, play(CARD.rangedAttack4)).state.boss.life).toBe(27);
    const heavy: GameState = {
      ...fog,
      arena: { name: "Test", modifiers: { melee: -5 }, heroDamage: 0 },
    };
    expect(run(heavy, play(CARD.meleeAttack3)).state.boss.life).toBe(30);
  });
});

describe("challenges", () => {
  it("Glass Boss: half life (rounded up), every attack 2 stronger", () => {
    const { state } = fightWith({ challenge: "glassBoss" }, bossWith({ life: { base: 31 } }));
    expect(state.boss.life).toBe(16);
    expect(state.plannedAttacks["hero-1"]?.value).toBe(7);
  });

  it("Iron Shields: every shield 2 higher, nothing for a boss without shields", () => {
    const round2 = toNextRound(fightWith({ challenge: "ironShields" }, bossWith()).state);
    expect(round2.state.boss.shields).toEqual({ melee: 5, ranged: 7, magic: 9 });
    const none = toNextRound(fightWith({ challenge: "ironShields" }).state);
    expect(none.state.boss.shields).toBeNull();
  });

  it("Short Fuse: enraged from round 3", () => {
    const round2 = toNextRound(fightWith({ challenge: "shortFuse" }).state);
    expect(round2.state.boss.enraged).toBe(false);
    expect(toNextRound(round2.state).state.boss.enraged).toBe(true);
  });

  it("refuse an unknown challenge", () => {
    const setup = run(
      createGame({ boss: bossWith(), cards: CARDS, seed: "x" }),
      addDwarfWarrior,
      addHalflingMage,
    ).state;
    expect(
      rejectionOf(setup, {
        type: "startFight",
        rules: { challenge: "nope" },
      } as unknown as Command),
    ).toBe("badRules");
  });
});

describe("next attack preview", () => {
  const twoKinds = bossWith({
    shields: undefined,
    attacks: [
      { name: "Jab", value: 2, copies: 3 },
      { name: "Hook", value: 6, copies: 3 },
    ],
  });

  it("shows what each hero will face next round", () => {
    const { state } = fightWith({}, twoKinds);
    const preview = previewAttacks(state);
    const next = toNextRound(state).state.plannedAttacks;
    expect(preview["hero-1"]).toEqual({ name: next["hero-1"]?.name, value: next["hero-1"]?.value });
    expect(preview["hero-2"]).toEqual({ name: next["hero-2"]?.name, value: next["hero-2"]?.value });
  });

  it("shows nothing when the deck will be reshuffled first", () => {
    const { state } = fightWith({}); // one attack card: reshuffled every round
    expect(previewAttacks(state)).toEqual({ "hero-1": null, "hero-2": null });
  });
});
