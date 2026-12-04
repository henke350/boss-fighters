/**
 * The boss's young (our rule, not in the original game): guards that stand in front of the boss
 * wherever it is, take every hit themselves and bite a hero each round.
 */
import { describe, expect, it } from "vitest";
import { reachOf } from "./actions";
import type { BossDefinition } from "./definitions";
import {
  bossWith,
  CARD,
  eventsOfType,
  fightInActionPhase,
  play,
  run,
  toNextRound,
} from "./testing/fixtures";

/** 30 life; the first hit brings it under 90% and calls one hatchling of 4 life per hero. */
const mother: BossDefinition = bossWith({
  abilities: [
    {
      name: "Cry",
      when: { on: "lifeAtMost", percent: 90 },
      then: [
        { do: "callBrood", guards: { name: "Hatchling", perHero: 1, life: 4 }, bite: 1 },
        { do: "takeOff" },
      ],
    },
  ],
});

function called() {
  return run(fightInActionPhase(mother).state, play(CARD.rangedAttack4));
}

describe("the boss's young", () => {
  it("arrive one per hero and stand in front of the boss, even in the air", () => {
    const { state, events } = called();
    expect(state.boss.life).toBe(26);
    expect(state.boss.position).toBe("air");
    expect(state.boss.brood).toEqual({ bite: 1 });
    expect(state.boss.guards).toEqual([
      { name: "Hatchling", life: 4, startingLife: 4 },
      { name: "Hatchling", life: 4, startingLife: 4 },
    ]);
    expect(eventsOfType(events, "broodCalled")).toEqual([
      { type: "broodCalled", name: "Hatchling", count: 2, life: 4, bite: 1 },
    ]);
    expect(reachOf(state, "melee")).toBe("guard");
    expect(reachOf(state, "ranged")).toBe("guard");
  });

  it("take every hit of every type, and what is left goes into the next one", () => {
    const first = run(called().state, play(CARD.meleeAttack3));
    expect(first.state.boss.life).toBe(26);
    expect(first.state.boss.guards.map((guard) => guard.life)).toEqual([1, 4]);

    const second = run(first.state, play(CARD.rangedAttack4));
    expect(second.state.boss.guards.map((guard) => guard.life)).toEqual([0, 1]);
    expect(second.state.boss.life).toBe(26);
    expect(second.state.heroes[0]?.stats.damage).toBe(8);
  });

  it("leave the boss open again once the last one falls", () => {
    const state = run(called().state, play(CARD.meleeAttack3), play(CARD.rangedAttack4)).state;
    const last = run(state, play(CARD.meleeAttack3));
    expect(eventsOfType(last.events, "broodDefeated")).toHaveLength(1);
    expect(last.state.boss.brood).toBeNull();
    expect(last.state.boss.guards).toEqual([]);
    // The boss is still in the air: ranged reaches it again.
    expect(reachOf(last.state, "ranged")).toBe("boss");
    expect(run(last.state, play(CARD.rangedAttack4)).state.boss.life).toBe(22);
  });

  it("bite a random hero each at the start of every round, and never grab", () => {
    const { events } = toNextRound(called().state);
    expect(eventsOfType(events, "broodBit")).toHaveLength(2);
    expect(eventsOfType(events, "attackStrengthened")).toHaveLength(2);
    expect(eventsOfType(events, "heroGrabbed")).toHaveLength(0);
  });
});
