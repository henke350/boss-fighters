/**
 * Where the boss is (our rule, not in the original game): on the ground, in the air or under
 * water. Damage types that can't reach it hit its guards instead (tentacles), and with no guards
 * left those cards are refused.
 */
import { describe, expect, it } from "vitest";
import { cardReach, reachOf } from "./actions";
import type { BossDefinition } from "./definitions";
import {
  bossWith,
  CARD,
  CARDS,
  eventsOfType,
  fightInActionPhase,
  passUntilAttackPhase,
  play,
  rejectionOf,
  run,
  toNextRound,
} from "./testing/fixtures";

/** Flies in odd rounds, lands in even ones, crashes when its ranged shield breaks. */
const flyer: BossDefinition = bossWith({
  shields: { fromRound: 1, values: { melee: 3, ranged: 2, magic: 7 } },
  abilities: [
    {
      name: "Takes Wing",
      when: { on: "roundStart", from: 1, every: 2 },
      if: { position: "ground", grounded: false },
      then: [{ do: "takeOff" }],
    },
    {
      name: "Lands",
      when: { on: "roundStart", from: 2, every: 2 },
      if: { position: "air" },
      then: [{ do: "land" }],
    },
    {
      name: "Wing Torn",
      when: { on: "shieldBroken", damageType: "ranged" },
      if: { position: "air" },
      then: [{ do: "land" }],
    },
    {
      name: "Grounded",
      when: { on: "lifeAtMost", percent: 50 },
      then: [{ do: "land", forGood: true }],
    },
  ],
});

/** Dives in odd rounds with one 4-life tentacle per hero, surfaces in even ones. No shields. */
const diver: BossDefinition = bossWith({
  shields: undefined,
  abilities: [
    {
      name: "Dive",
      when: { on: "roundStart", from: 1, every: 2 },
      if: { position: "ground", grounded: false },
      then: [{ do: "dive", guards: { name: "Tentacle", perHero: 1, life: 4 } }],
    },
    {
      name: "Surface",
      when: { on: "roundStart", from: 2, every: 2 },
      if: { position: "water" },
      then: [{ do: "surface" }],
    },
    {
      name: "Splash",
      when: { on: "roundStart" },
      if: { position: "water" },
      then: [{ do: "message", text: "Splash" }],
    },
    {
      name: "Sealed",
      when: { on: "lifeAtMost", percent: 50 },
      then: [{ do: "surface", forGood: true }],
    },
  ],
});

const triggered = (events: Parameters<typeof eventsOfType>[0]) =>
  eventsOfType(events, "abilityTriggered").map((e) => e.name);

describe("flying bosses", () => {
  it("refuse melee cards while flying, and keep the action", () => {
    const { state, events } = fightInActionPhase(flyer);
    expect(state.boss.position).toBe("air");
    expect(eventsOfType(events, "bossTookOff")).toHaveLength(1);
    expect(rejectionOf(state, play(CARD.meleeAttack3))).toBe("outOfReach");
    expect(rejectionOf(state, play(CARD.meleeSupport3))).toBe("outOfReach");
    expect(run(state, play(CARD.rangedAttack4)).state.boss.life).toBeLessThan(state.boss.life);
  });

  it("can be hit in melee once it lands", () => {
    const round2 = toNextRound(fightInActionPhase(flyer).state);
    expect(round2.state.boss.position).toBe("ground");
    expect(eventsOfType(round2.events, "bossLanded")).toEqual([
      { type: "bossLanded", forGood: false },
    ]);
    expect(run(round2.state, play(CARD.meleeAttack3)).state.boss.shields?.melee).toBe(0);
    expect(toNextRound(round2.state).state.boss.position).toBe("air");
  });

  it("an ability can bring it down mid-round", () => {
    const { state, events } = run(fightInActionPhase(flyer).state, play(CARD.rangedAttack4));
    expect(eventsOfType(events, "bossLanded")).toHaveLength(1);
    expect(state.boss.position).toBe("ground");
  });

  it("stays down for good once grounded, and its take-off ability no longer fires", () => {
    const wounded = bossWith({ ...flyer, life: { base: 8 }, shields: undefined });
    const hit = run(fightInActionPhase(wounded).state, play(CARD.rangedAttack4)); // 8 → 4
    expect(hit.state.boss.grounded).toBe(true);
    expect(hit.state.boss.position).toBe("ground");
    const round3 = toNextRound(toNextRound(hit.state).state);
    expect(round3.state.boss.position).toBe("ground");
    expect(eventsOfType(round3.events, "bossTookOff")).toEqual([]);
    expect(triggered(round3.events)).not.toContain("Takes Wing");
  });

  it("an ability with a position condition skips when the boss is elsewhere", () => {
    // Round 2: landed already by "Lands"; breaking the ranged shield must not fire Wing Torn.
    const round2 = toNextRound(fightInActionPhase(flyer).state);
    const shot = run(round2.state, play(CARD.rangedAttack4));
    expect(eventsOfType(shot.events, "shieldBroken")).toHaveLength(1);
    expect(triggered(shot.events)).not.toContain("Wing Torn");
  });
});

describe("diving bosses and their guards", () => {
  it("dive and raise one guard per hero", () => {
    const { state, events } = fightInActionPhase(diver);
    expect(state.boss.position).toBe("water");
    expect(eventsOfType(events, "bossDived")).toHaveLength(1);
    expect(eventsOfType(events, "guardsRose")).toEqual([
      { type: "guardsRose", name: "Tentacle", count: 2, life: 4 },
    ]);
    expect(state.boss.guards).toEqual([
      { name: "Tentacle", life: 4, startingLife: 4 },
      { name: "Tentacle", life: 4, startingLife: 4 },
    ]);
    expect(triggered(events)).toContain("Splash");
  });

  it("send melee and ranged to the guards, overflowing to the next and lost after the last", () => {
    const start = fightInActionPhase(diver).state;
    const club = run(start, play(CARD.meleeAttack3));
    expect(club.state.boss.life).toBe(30);
    expect(club.state.boss.guards.map((g) => g.life)).toEqual([1, 4]);
    expect(eventsOfType(club.events, "guardDamaged")).toEqual([
      { type: "guardDamaged", index: 0, amount: 3, life: 1, damageType: "melee" },
    ]);

    const shot = run(club.state, play(CARD.rangedAttack4));
    expect(shot.state.boss.guards.map((g) => g.life)).toEqual([0, 1]);
    expect(eventsOfType(shot.events, "guardCut")).toEqual([{ type: "guardCut", index: 0 }]);

    const last = run(shot.state, play(CARD.rangedAttack4));
    expect(last.state.boss.guards.map((g) => g.life)).toEqual([0, 0]);
    expect(last.state.boss.life).toBe(30);
  });

  it("let magic reach the boss under water", () => {
    const { state } = run(fightInActionPhase(diver).state, play(CARD.hasteMagic2));
    expect(state.boss.life).toBe(28);
    expect(state.boss.guards.map((g) => g.life)).toEqual([4, 4]);
  });

  it("split a card with several damage types between the guards and the boss", () => {
    const { state, events } = run(fightInActionPhase(diver).state, play(CARD.meteor));
    const toGuards = eventsOfType(events, "guardDamaged").reduce((sum, e) => sum + e.amount, 0);
    const toBoss = eventsOfType(events, "bossDamaged");
    expect(toBoss).toHaveLength(1);
    expect(toBoss[0]?.source).toBe("magic");
    expect(toGuards).toBe(8 - state.boss.guards.reduce((sum, g) => sum + g.life, 0));
    expect(toGuards).toBeGreaterThanOrEqual(2);
  });

  it("refuse melee and ranged once every guard is cut, keeping the card and the action", () => {
    const cut = run(
      fightInActionPhase(diver).state,
      play(CARD.rangedAttack4),
      play(CARD.rangedAttack4),
    );
    expect(rejectionOf(cut.state, play(CARD.meleeAttack3))).toBe("outOfReach");
    expect(rejectionOf(cut.state, play(CARD.rangedAttack4))).toBe("outOfReach");
    expect(run(cut.state, play(CARD.hasteMagic2)).state.boss.life).toBe(28);
  });

  it("grab one different hero per standing guard, who has one action fewer next round", () => {
    const attack = passUntilAttackPhase(fightInActionPhase(diver).state);
    const grabbed = eventsOfType(attack.events, "heroGrabbed").map((e) => e.heroId);
    expect(new Set(grabbed)).toEqual(new Set(["hero-1", "hero-2"]));
    expect(attack.state.heroes.every((h) => h.grabbed)).toBe(true);

    const round2 = toNextRound(fightInActionPhase(diver).state);
    expect(round2.state.heroes.map((h) => h.actionsLeft)).toEqual([2, 2]);
    expect(eventsOfType(round2.events, "heroHeld")).toHaveLength(2);

    const released = passUntilAttackPhase(round2.state);
    expect(eventsOfType(released.events, "heroReleased")).toHaveLength(2);
    expect(released.state.heroes.every((h) => !h.grabbed)).toBe(true);
    expect(eventsOfType(released.events, "heroGrabbed")).toEqual([]);
  });

  it("grab only with the guards still standing", () => {
    const oneCut = run(fightInActionPhase(diver).state, play(CARD.rangedAttack4));
    const attack = passUntilAttackPhase(oneCut.state);
    expect(eventsOfType(attack.events, "heroGrabbed")).toHaveLength(1);
  });

  it("sink the standing guards when the boss surfaces", () => {
    const oneCut = run(fightInActionPhase(diver).state, play(CARD.rangedAttack4));
    const round2 = toNextRound(oneCut.state);
    expect(round2.state.boss.position).toBe("ground");
    expect(round2.state.boss.guards).toEqual([]);
    expect(eventsOfType(round2.events, "bossSurfaced")).toEqual([
      { type: "bossSurfaced", forGood: false },
    ]);
    expect(eventsOfType(round2.events, "guardsSank")).toEqual([{ type: "guardsSank", count: 1 }]);
    expect(triggered(round2.events)).not.toContain("Splash");
  });

  it("surface for good and never dive again", () => {
    const small = bossWith({ ...diver, life: { base: 4 } });
    const hit = run(fightInActionPhase(small).state, play(CARD.hasteMagic2)); // 4 → 2
    expect(hit.state.boss.position).toBe("ground");
    expect(hit.state.boss.grounded).toBe(true);
    expect(hit.state.boss.guards).toEqual([]);
    expect(eventsOfType(hit.events, "bossSurfaced")).toEqual([
      { type: "bossSurfaced", forGood: true },
    ]);
    const round3 = toNextRound(toNextRound(hit.state).state);
    expect(round3.state.boss.position).toBe("ground");
    expect(triggered(round3.events)).not.toContain("Dive");
  });
});

describe("staying down for good", () => {
  it("pins a boss that is already on the ground without saying it surfaced", () => {
    const small = bossWith({ ...diver, life: { base: 4 } });
    const round2 = toNextRound(fightInActionPhase(small).state);
    expect(round2.state.boss.position).toBe("ground");
    const hit = run(round2.state, play(CARD.hasteMagic2)); // 4 → 2: Sealed
    expect(hit.state.boss.grounded).toBe(true);
    expect(eventsOfType(hit.events, "bossSurfaced")).toEqual([]);
    expect(eventsOfType(hit.events, "bossPinned")).toEqual([
      { type: "bossPinned", position: "water" },
    ]);
  });
});

describe("reach", () => {
  it("tells where each damage type and card lands", () => {
    const water = fightInActionPhase(diver).state;
    expect(reachOf(water, "melee")).toBe("guard");
    expect(reachOf(water, "ranged")).toBe("guard");
    expect(reachOf(water, "magic")).toBe("boss");
    expect(cardReach(water, CARDS[CARD.meleeAttack3]!)).toBe("guard");
    expect(cardReach(water, CARDS[CARD.hasteMagic2]!)).toBe("boss");
    expect(cardReach(water, CARDS[CARD.meteor]!)).toBe("guard");
    expect(cardReach(water, CARDS[CARD.protection3]!)).toBe("boss");

    const cut = run(water, play(CARD.rangedAttack4), play(CARD.rangedAttack4)).state;
    expect(cardReach(cut, CARDS[CARD.meteor]!)).toBe("blocked");

    const air = fightInActionPhase(flyer).state;
    expect(reachOf(air, "melee")).toBe("blocked");
    expect(cardReach(air, CARDS[CARD.meleeSupport3]!)).toBe("blocked");
    expect(cardReach(air, CARDS[CARD.rangedAttack4]!)).toBe("boss");
  });
});
