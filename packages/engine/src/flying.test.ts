/** Flying bosses (our rule, not in the original game): melee can't reach a boss in the air. */
import { describe, expect, it } from "vitest";
import { strikesInMelee } from "./actions";
import type { BossDefinition } from "./definitions";
import {
  bossWith,
  CARD,
  CARDS,
  eventsOfType,
  fightInActionPhase,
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
      then: [{ do: "takeOff" }],
    },
    { name: "Lands", when: { on: "roundStart", from: 2, every: 2 }, then: [{ do: "land" }] },
    {
      name: "Wing Torn",
      when: { on: "shieldBroken", damageType: "ranged" },
      then: [{ do: "land" }],
    },
    {
      name: "Grounded",
      when: { on: "lifeAtMost", percent: 50 },
      then: [{ do: "land", forGood: true }],
    },
  ],
});

describe("flying bosses", () => {
  it("refuse melee cards while flying, and keep the action", () => {
    const { state, events } = fightInActionPhase(flyer);
    expect(state.boss.flying).toBe(true);
    expect(eventsOfType(events, "bossTookOff")).toHaveLength(1);
    expect(rejectionOf(state, play(CARD.meleeAttack3))).toBe("outOfReach");
    expect(rejectionOf(state, play(CARD.meleeSupport3))).toBe("outOfReach");
    expect(run(state, play(CARD.rangedAttack4)).state.boss.life).toBeLessThan(state.boss.life);
  });

  it("can be hit in melee once it lands", () => {
    const round2 = toNextRound(fightInActionPhase(flyer).state);
    expect(round2.state.boss.flying).toBe(false);
    expect(eventsOfType(round2.events, "bossLanded")).toEqual([
      { type: "bossLanded", forGood: false },
    ]);
    const hit = run(round2.state, play(CARD.meleeAttack3)).state;
    expect(hit.boss.shields?.melee).toBe(0);
    expect(toNextRound(round2.state).state.boss.flying).toBe(true);
  });

  it("an ability can bring it down mid-round", () => {
    // Ranged 4 against the ranged shield of 2: the shield breaks and the boss crashes.
    const { state, events } = run(fightInActionPhase(flyer).state, play(CARD.rangedAttack4));
    expect(eventsOfType(events, "bossLanded")).toHaveLength(1);
    expect(state.boss.flying).toBe(false);
  });

  it("stays down for good once grounded", () => {
    const wounded = bossWith({
      ...flyer,
      life: { base: 8 },
      shields: undefined,
    });
    const hit = run(fightInActionPhase(wounded).state, play(CARD.rangedAttack4)); // 8 → 4
    expect(hit.state.boss.grounded).toBe(true);
    expect(hit.state.boss.flying).toBe(false);
    const round3 = toNextRound(toNextRound(hit.state).state);
    expect(round3.state.boss.flying).toBe(false);
    expect(eventsOfType(round3.events, "bossTookOff")).toEqual([]);
  });

  it("knows which cards strike in melee", () => {
    expect(strikesInMelee(CARDS[CARD.meleeAttack3]!)).toBe(true);
    expect(strikesInMelee(CARDS[CARD.meleeSupport3]!)).toBe(true);
    expect(strikesInMelee(CARDS[CARD.rangedAttack4]!)).toBe(false);
  });
});
