/**
 * Boss tricks (our rules, not in the original game): weak spot, charged attack, burrowing and
 * hunting the hero who hurt it most. Plus the per-hero fight stats used by the recap.
 */
import { describe, expect, it } from "vitest";
import { reachOf } from "./actions";
import type { BossDefinition } from "./definitions";
import type { GameState } from "./state";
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

const withBoss = (state: GameState, boss: Partial<GameState["boss"]>): GameState => ({
  ...state,
  boss: { ...state.boss, ...boss },
});

describe("weak spot", () => {
  const rune: BossDefinition = bossWith({
    shields: undefined,
    abilities: [{ name: "Rune", when: { on: "roundStart" }, then: [{ do: "weakSpot", bonus: 2 }] }],
  });

  it("is chosen each round and never the same type twice in a row", () => {
    let state = fightInActionPhase(rune).state;
    const types = [state.boss.weakSpot?.type];
    for (let round = 2; round <= 8; round++) {
      const next = toNextRound(state);
      expect(eventsOfType(next.events, "weakSpotChosen")).toHaveLength(1);
      state = next.state;
      types.push(state.boss.weakSpot?.type);
    }
    expect(types.every((t) => t !== undefined)).toBe(true);
    types.slice(1).forEach((t, i) => expect(t).not.toBe(types[i]));
  });

  it("adds its bonus to Attacks and Supports of that type, not to a failed Support", () => {
    const melee = withBoss(fightInActionPhase(rune).state, {
      weakSpot: { type: "melee", bonus: 2 },
    });
    expect(run(melee, play(CARD.meleeSupport3)).state.boss.life).toBe(30);
    const club = run(melee, play(CARD.meleeAttack3));
    expect(club.state.boss.life).toBe(25);
    expect(run(club.state, play(CARD.meleeSupport3)).state.boss.life).toBe(20);
    expect(run(melee, play(CARD.rangedAttack4)).state.boss.life).toBe(26);
  });
});

describe("charged attacks", () => {
  const inferno: BossDefinition = bossWith({
    shields: { fromRound: 1, values: { melee: 3, ranged: 5, magic: 7 } },
    abilities: [
      {
        name: "Inferno",
        when: { on: "roundStart" },
        then: [{ do: "charge", name: "Inferno", rounds: 2, damage: 6, breakAt: 10 }],
      },
    ],
  });

  it("starts once, counts damage to shields and life, and breaks when enough is dealt", () => {
    const { state, events } = fightInActionPhase(inferno);
    expect(eventsOfType(events, "chargeStarted")).toEqual([
      { type: "chargeStarted", name: "Inferno", rounds: 2, damage: 6, needed: 10 },
    ]);
    const shot = run(state, play(CARD.rangedAttack4)); // into the ranged shield
    expect(shot.state.boss.charge?.dealt).toBe(4);
    const club = run(shot.state, play(CARD.meleeAttack3), play(CARD.meleeAttack3)); // 3 shield + 3 life
    expect(eventsOfType(club.events, "chargeBroken")).toEqual([
      { type: "chargeBroken", name: "Inferno" },
    ]);
    expect(club.state.boss.charge).toBeNull();
  });

  it("counts poison damage too", () => {
    const poisoned = withBoss(fightInActionPhase(inferno).state, { poison: 3 });
    expect(toNextRound(poisoned).state.boss.charge?.dealt).toBe(3);
  });

  it("does not count damage to guards", () => {
    const water = withBoss(fightInActionPhase(inferno).state, {
      position: "water",
      guards: [{ name: "Tentacle", life: 9, startingLife: 9 }],
    });
    expect(run(water, play(CARD.meleeAttack3)).state.boss.charge?.dealt).toBe(0);
  });

  it("goes off on every hero in the second round's Attack phase, then can start again", () => {
    const round1 = passUntilAttackPhase(fightInActionPhase(inferno).state);
    expect(eventsOfType(round1.events, "chargeUnleashed")).toEqual([]);
    expect(round1.state.boss.charge?.roundsLeft).toBe(1);

    const round2 = toNextRound(fightInActionPhase(inferno).state);
    expect(eventsOfType(round2.events, "chargeStarted")).toEqual([]);
    const attack = passUntilAttackPhase(round2.state);
    expect(eventsOfType(attack.events, "chargeUnleashed")).toEqual([
      { type: "chargeUnleashed", name: "Inferno", damage: 6 },
    ]);
    expect(eventsOfType(attack.events, "heroDamaged")).toEqual([
      { type: "heroDamaged", heroId: "hero-1", amount: 6 },
      { type: "heroDamaged", heroId: "hero-2", amount: 6 },
    ]);
    expect(attack.state.boss.charge).toBeNull();
    expect(eventsOfType(toNextRound(round2.state).events, "chargeStarted")).toHaveLength(1);
  });
});

describe("hunting prey", () => {
  const hunter: BossDefinition = bossWith({
    shields: undefined,
    abilities: [
      { name: "Scent", when: { on: "roundStart", from: 2 }, then: [{ do: "huntPrey", amount: 2 }] },
      {
        name: "Pounce",
        when: { on: "roundStart", from: 2 },
        then: [{ do: "strengthenAttacks", amount: 1, target: "hunted" }],
      },
    ],
  });

  it("hunts the hero who dealt the most damage last round", () => {
    const dealt = run(
      fightInActionPhase(hunter).state,
      play(CARD.meleeAttack3),
      play(CARD.rangedAttack4),
    );
    const round2 = toNextRound(dealt.state);
    expect(eventsOfType(round2.events, "preyHunted")).toEqual([
      { type: "preyHunted", heroId: "hero-2", amount: 2 },
    ]);
    expect(round2.state.heroes.map((h) => h.hunted)).toEqual([false, true]);
    expect(round2.state.plannedAttacks["hero-2"]?.value).toBe(5 + 2 + 1);
    expect(round2.state.plannedAttacks["hero-1"]?.value).toBe(5);
  });

  it("hunts nobody when nobody dealt damage, and one of the tied heroes on a tie", () => {
    const quiet = toNextRound(fightInActionPhase(hunter).state);
    expect(eventsOfType(quiet.events, "preyHunted")).toEqual([]);
    expect(quiet.state.heroes.some((h) => h.hunted)).toBe(false);

    const tie = run(
      fightInActionPhase(hunter).state,
      play(CARD.meleeAttack3),
      play(CARD.meleeAttack3),
    );
    const round2 = toNextRound(tie.state);
    expect(round2.state.heroes.filter((h) => h.hunted)).toHaveLength(1);
    expect(toNextRound(round2.state).state.heroes.some((h) => h.hunted)).toBe(false);
  });
});

describe("burrowing", () => {
  const mole: BossDefinition = bossWith({
    shields: undefined,
    life: { base: 30 },
    abilities: [
      {
        name: "Dig",
        when: { on: "roundStart", from: 1, every: 2 },
        if: { position: "ground", grounded: false },
        then: [{ do: "burrow", guards: { name: "Tick", perHero: 1, life: 3 } }],
      },
      {
        name: "Erupt",
        when: { on: "roundStart", from: 2, every: 2 },
        if: { position: "underground" },
        then: [{ do: "emerge" }],
      },
      {
        name: "Cornered",
        when: { on: "lifeAtMost", percent: 50 },
        then: [{ do: "emerge", forGood: true }],
      },
    ],
  });

  it("keeps ranged out of reach (ticks take it) while melee and magic hit the boss", () => {
    const { state, events } = fightInActionPhase(mole);
    expect(state.boss.position).toBe("underground");
    expect(eventsOfType(events, "bossBurrowed")).toHaveLength(1);
    expect(reachOf(state, "ranged")).toBe("guard");
    expect(reachOf(state, "melee")).toBe("boss");
    expect(run(state, play(CARD.rangedAttack4)).state.boss.guards.map((g) => g.life)).toEqual([
      0, 2,
    ]);
    expect(run(state, play(CARD.meleeAttack3)).state.boss.life).toBe(27);
  });

  it("emerges the next round, and for good once cornered", () => {
    const round2 = toNextRound(fightInActionPhase(mole).state);
    expect(round2.state.boss.position).toBe("ground");
    expect(eventsOfType(round2.events, "bossEmerged")).toEqual([
      { type: "bossEmerged", forGood: false },
    ]);
    const small = bossWith({ ...mole, life: { base: 4 } });
    const hit = run(fightInActionPhase(small).state, play(CARD.meleeAttack3));
    expect(eventsOfType(hit.events, "bossEmerged")).toEqual([
      { type: "bossEmerged", forGood: true },
    ]);
    expect(hit.state.boss.grounded).toBe(true);
  });
});

describe("fight stats", () => {
  it("count damage, cards, broken shields and the best hit per hero", () => {
    const boss = bossWith({ shields: { fromRound: 1, values: { melee: 2, ranged: 9, magic: 9 } } });
    const { state } = run(
      fightInActionPhase(boss).state,
      play(CARD.meleeAttack3), // hero-1: 2 into the shield (breaks it) + 1 life
      play(CARD.protection3), // hero-2: no damage
      { type: "chooseHero", heroId: "hero-1" },
      play(CARD.meleeAttack3), // hero-1: 3 life
    );
    expect(state.heroes[0]?.stats).toEqual({
      damage: 6,
      cards: 2,
      shieldsBroken: 1,
      bestHit: { cardId: CARD.meleeAttack3, damage: 3 },
    });
    expect(state.heroes[1]?.stats).toEqual({
      damage: 0,
      cards: 1,
      shieldsBroken: 0,
      bestHit: null,
    });
  });
});
