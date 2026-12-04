/**
 * The wheel of fortune (our rule, not in the original game): a result per round, one re-spin
 * before the first card, and the payout when that first card is played.
 */
import { describe, expect, it } from "vitest";
import { WHEEL_RESULTS, type BossDefinition, type WheelResult } from "./definitions";
import type { Command } from "./messages";
import type { GameState } from "./state";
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
  abilities: [{ name: "Spin", when: { on: "roundStart", from: 2 }, then: [{ do: "spinWheel" }] }],
});
const respinWheel: Command = { type: "respinWheel" };

/** Round 2's Action phase, hero-1 to act, nothing played yet. */
function round2(boss = gambler) {
  return toNextRound(fightInActionPhase(boss).state);
}

/** The same moment, with the wheel showing this result (still to pay out). */
function landedOn(result: WheelResult, boss: Partial<GameState["boss"]> = {}): GameState {
  const state = round2().state;
  return {
    ...state,
    boss: { ...state.boss, ...boss, wheel: { result, respun: false, settled: false } },
  };
}

describe("wheel of fortune", () => {
  it("spins at the start of the round and waits for the first card to pay out", () => {
    const { state, events } = round2();
    const [spun] = eventsOfType(events, "wheelSpun");
    expect(WHEEL_RESULTS).toContain(spun?.result);
    expect(spun).toMatchObject({ respin: false });
    expect(state.boss.wheel).toEqual({ result: spun?.result, respun: false, settled: false });
    expect(eventsOfType(events, "wheelSettled")).toEqual([]);
  });

  it("is gone when the next round starts without a spin", () => {
    const once = bossWith({
      abilities: [
        { name: "Spin", when: { on: "roundStart", round: 2 }, then: [{ do: "spinWheel" }] },
      ],
    });
    const round3 = toNextRound(round2(once).state);
    expect(round3.state.boss.wheel).toBeNull();
  });

  it("an enraged boss spins twice and keeps the result that is worse for the heroes", () => {
    const furious = bossWith({ ...gambler, enrage: { round: 2, attackBonus: 0 } });
    const [spun] = eventsOfType(round2(furious).events, "wheelSpun");
    if (!spun?.discarded) throw new Error("an enraged spin names the result it threw away");
    expect(WHEEL_RESULTS.indexOf(spun.result)).toBeLessThanOrEqual(
      WHEEL_RESULTS.indexOf(spun.discarded),
    );
  });

  it("pays out with the first card of the round, and only once", () => {
    const first = run(landedOn("houseWins", { life: 20 }), play(CARD.drawAll1));
    expect(eventsOfType(first.events, "wheelSettled")).toEqual([
      { type: "wheelSettled", result: "houseWins" },
    ]);
    expect(first.state.boss.life).toBe(24);
    const second = run(first.state, play(CARD.drawAll1));
    expect(eventsOfType(second.events, "wheelSettled")).toEqual([]);
    expect(second.state.boss.life).toBe(24);
  });

  it("pays out when the first hero passes instead of playing", () => {
    const passed = run(landedOn("houseWins", { life: 20 }), pass);
    expect(passed.state.boss.wheel?.settled).toBe(true);
    expect(passed.state.boss.life).toBe(24);
  });

  it("jackpot doubles every planned attack", () => {
    const before = landedOn("jackpot");
    const after = run(before, pass).state;
    for (const hero of before.heroes) {
      const planned = before.plannedAttacks[hero.id]?.value ?? 0;
      expect(after.plannedAttacks[hero.id]?.value).toBe(planned * 2);
    }
  });

  it("house wins never heals above the starting life", () => {
    const full = landedOn("houseWins");
    const after = run(full, pass);
    expect(after.state.boss.life).toBe(full.boss.startingLife);
    expect(eventsOfType(after.events, "bossHealed")).toEqual([]);
  });

  it("loaded dice raises every shield by 2", () => {
    const before = landedOn("loadedDice");
    const after = run(before, pass).state;
    expect(after.boss.shields).toEqual({
      melee: (before.boss.shields?.melee ?? 0) + 2,
      ranged: (before.boss.shields?.ranged ?? 0) + 2,
      magic: (before.boss.shields?.magic ?? 0) + 2,
    });
  });

  it("sticky fingers names one hero who loses a card", () => {
    const after = run(landedOn("stickyFingers"), pass);
    const [stolen] = eventsOfType(after.events, "cardStolen");
    expect(["hero-1", "hero-2"]).toContain(stolen?.heroId);
  });

  it("shuffle swaps two heroes' incoming attacks", () => {
    const state = landedOn("shuffle");
    const before = {
      ...state,
      plannedAttacks: {
        "hero-1": { name: "Left", value: 2, effects: [] },
        "hero-2": { name: "Right", value: 9, effects: [] },
      },
    };
    const after = run(before, pass);
    expect(after.state.plannedAttacks["hero-1"]?.name).toBe("Right");
    expect(after.state.plannedAttacks["hero-2"]?.name).toBe("Left");
    expect(eventsOfType(after.events, "attacksSwapped")).toHaveLength(1);
  });

  it("lucky day heals every hero when the app counts health", () => {
    const state = landedOn("luckyDay");
    const hurt: GameState = {
      ...state,
      rules: { ...state.rules, trackHealth: true },
      heroes: state.heroes.map((hero) => ({ ...hero, health: 5 })),
    };
    expect(run(hurt, pass).state.heroes.map((hero) => hero.health)).toEqual([7, 7]);
  });

  it("bust drops the shields for the round", () => {
    const before = landedOn("bust");
    expect(before.boss.shields).not.toBeNull();
    const after = run(before, pass);
    expect(after.state.boss.shields).toBeNull();
    expect(eventsOfType(after.events, "shieldsDropped")).toHaveLength(1);
  });

  it("a hero may spin again once, for one action, before the first card", () => {
    const before = landedOn("jackpot");
    const actions = before.heroes[0]?.actionsLeft ?? 0;
    const again = run(before, respinWheel);
    expect(eventsOfType(again.events, "wheelSpun")).toMatchObject([
      { respin: true, heroId: "hero-1" },
    ]);
    expect(again.state.heroes[0]?.actionsLeft).toBe(actions - 1);
    expect(again.state.boss.wheel).toMatchObject({ respun: true, settled: true });
    // The new result paid out at once, and there is no third spin.
    expect(eventsOfType(again.events, "wheelSettled")).toHaveLength(1);
    expect(rejectionOf(again.state, respinWheel)).toBe("noRespin");
  });

  it("refuses to spin again after a card was played, or without a wheel", () => {
    const played = run(landedOn("jackpot"), play(CARD.drawAll1)).state;
    expect(rejectionOf(played, respinWheel)).toBe("noRespin");
    expect(rejectionOf(fightInActionPhase(gambler).state, respinWheel)).toBe("noRespin");
  });
});
