/**
 * Two late surprises (our rules, not in the original game): a boss that shows its true form and
 * fights with a second attack list, and a fight that moves underground, where arrows fly half
 * blind.
 */
import { describe, expect, it } from "vitest";
import type { BossDefinition } from "./definitions";
import { previewAttacks } from "./preview";
import type { GameState } from "./state";
import {
  bossWith,
  CARD,
  eventsOfType,
  fightInActionPhase,
  play,
  run,
  toNextRound,
} from "./testing/fixtures";

/** 30 life; the first hit brings it under 90%. */
const masked: BossDefinition = bossWith({
  abilities: [
    { name: "Mask Off", when: { on: "lifeAtMost", percent: 90 }, then: [{ do: "unmask" }] },
  ],
  trueForm: {
    name: "The Thing Beneath",
    attacks: [
      {
        name: "Drain",
        value: 3,
        heal: 2,
        effects: [{ status: "panic", amount: 1, everyone: true }],
      },
    ],
  },
});

/** Hero 2 is charmed when hero 1 lands the hit that unmasks the boss. */
function unmasked() {
  const state = fightInActionPhase(masked).state;
  const charmed: GameState = {
    ...state,
    heroes: state.heroes.map((hero) => ({ ...hero, charmed: hero.id === "hero-2" })),
  };
  return run(charmed, play(CARD.rangedAttack4));
}

describe("a boss that shows its true form", () => {
  it("frees charmed heroes and takes a new attack deck, but keeps this round's attacks", () => {
    const { state, events } = unmasked();
    expect(state.boss.unmasked).toBe(true);
    expect(eventsOfType(events, "bossUnmasked")).toEqual([
      { type: "bossUnmasked", name: "The Thing Beneath", freed: ["hero-2"] },
    ]);
    expect(state.heroes.every((hero) => !hero.charmed)).toBe(true);
    expect(state.boss.attackDeck).toEqual([0]);
    expect(state.boss.attackDiscard).toEqual([]);
    expect(Object.values(state.plannedAttacks).map((attack) => attack.name)).toEqual([
      "Slam",
      "Slam",
    ]);
    expect(previewAttacks(state)["hero-1"]?.name).toBe("Drain");
  });

  it("attacks from the new list from the next round on", () => {
    const next = toNextRound(unmasked().state);
    expect(eventsOfType(next.events, "heroHit").map((hit) => hit.attack)).toEqual(["Slam", "Slam"]);
    expect(eventsOfType(next.events, "attackPlanned").map((attack) => attack.name)).toEqual([
      "Drain",
      "Drain",
    ]);
    expect(eventsOfType(next.events, "attackPlanned")[0]?.heal).toBe(2);
  });

  it("an attack can heal the boss and give every hero a status", () => {
    const planned = toNextRound(unmasked().state).state;
    expect(planned.boss.life).toBe(26);
    const before = planned.heroes.map((hero) => hero.statuses.panic);
    const { state, events } = toNextRound(planned);
    // Two attacks hit: 2 life back each (never above 30), and 1 Panic to everyone each time.
    expect(eventsOfType(events, "bossHealed").map((heal) => heal.amount)).toEqual([2, 2]);
    expect(state.boss.life).toBe(30);
    expect(eventsOfType(events, "statusChanged").filter((e) => e.status === "panic")).toHaveLength(
      4,
    );
    expect(before).toEqual([0, 0]);
  });

  it("only unmasks once", () => {
    const again = run(unmasked().state, play(CARD.rangedAttack4));
    expect(eventsOfType(again.events, "bossUnmasked")).toHaveLength(0);
  });
});

const digger: BossDefinition = bossWith({
  abilities: [
    { name: "Cave In", when: { on: "lifeAtMost", percent: 90 }, then: [{ do: "caveIn" }] },
  ],
});

describe("a fight that moves underground", () => {
  it("halves ranged damage, rounded up, and leaves other damage alone", () => {
    const fallen = run(fightInActionPhase(digger).state, play(CARD.rangedAttack4));
    // The hit that brings the cave down still counts in full.
    expect(fallen.state.boss.life).toBe(26);
    expect(fallen.state.boss.cavedIn).toBe(true);
    expect(eventsOfType(fallen.events, "cavedIn")).toHaveLength(1);
    expect(eventsOfType(fallen.events, "rangedHalved")).toHaveLength(0);

    const arrow = run(fallen.state, play(CARD.rangedAttack4));
    expect(eventsOfType(arrow.events, "rangedHalved")).toEqual([
      {
        type: "rangedHalved",
        heroId: arrow.events.find((e) => e.type === "cardPlayed")?.heroId,
        from: 4,
        to: 2,
      },
    ]);
    expect(arrow.state.boss.life).toBe(24);

    const club = run(arrow.state, play(CARD.meleeAttack3));
    expect(eventsOfType(club.events, "rangedHalved")).toHaveLength(0);
    expect(club.state.boss.life).toBe(21);
  });
});
