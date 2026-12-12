/**
 * Abilities that redraw what the boss drew this round: `redrawAttack` swaps the targeted heroes'
 * planned attacks for new ones from the attack deck, `redrawShields` raises the shields again.
 * The original app has the same idea in its `RedrawAttacks` and `RedrawShields` trigger actions
 * (docs/ANALYSIS.md §5.2).
 */
import { describe, expect, it } from "vitest";
import type { AbilityAction, BossAbilityDefinition, BossDefinition } from "./definitions";
import { createGame } from "./game";
import { fullAttackDeck } from "./round";
import type { FightRules, GameState } from "./state";
import {
  addDwarfWarrior,
  addHalflingMage,
  bossWith,
  CARDS,
  eventsOfType,
  run,
  toNextRound,
} from "./testing/fixtures";

const ATTACKS: BossDefinition["attacks"] = [
  { name: "Jab", value: 1 },
  { name: "Kick", value: 2 },
  { name: "Slam", value: 3 },
  { name: "Crush", value: 4 },
  { name: "Smash", value: 5 },
  { name: "Quake", value: 6 },
];

function bossRedrawing(
  then: AbilityAction[],
  when: BossAbilityDefinition["when"] = { on: "roundStart" },
  overrides: Partial<BossDefinition> = {},
) {
  return bossWith({
    attacks: ATTACKS,
    abilities: [{ name: "Second Thoughts", when, then }],
    ...overrides,
  });
}

function fight(boss: BossDefinition, rules: Partial<FightRules> = {}) {
  return run(
    createGame({ boss, cards: CARDS, seed: "redraw" }),
    addDwarfWarrior,
    addHalflingMage,
    { type: "startFight", rules },
    { type: "chooseStartingHero", heroId: "hero-1" },
  );
}

/** The value written on an attack, by name. */
const valueOf = (name: string) => ATTACKS.find((attack) => attack.name === name)?.value;

/** Deck and discard together always make up the whole attack deck. */
function expectDeckWhole(state: GameState, boss: BossDefinition) {
  const all = [...state.boss.attackDeck, ...state.boss.attackDiscard].sort();
  expect(all).toEqual(fullAttackDeck(boss).sort());
}

describe("an ability that redraws attacks", () => {
  it("gives every targeted hero a new attack from the deck", () => {
    const boss = bossRedrawing([{ do: "redrawAttack", target: "all" }]);
    const { state, events } = fight(boss);
    const planned = eventsOfType(events, "attackPlanned");
    const redrawn = eventsOfType(events, "attackRedrawn");
    expect(redrawn.map((event) => event.heroId)).toEqual(["hero-1", "hero-2"]);
    for (const event of redrawn) {
      expect(state.plannedAttacks[event.heroId]).toMatchObject({
        name: event.name,
        value: event.value,
      });
      expect(event.value).toBe(valueOf(event.name));
    }
    // The new attacks come from the deck: none of them is one already drawn this round.
    const first = planned.map((event) => event.name);
    for (const event of redrawn) expect(first).not.toContain(event.name);
    expectDeckWhole(state, boss);
  });

  it("only redraws the hunted hero's attack when the hunted are the target", () => {
    const boss = bossRedrawing([{ do: "redrawAttack", target: "hunted" }]);
    const { events } = fight(boss);
    expect(eventsOfType(events, "attackRedrawn")).toEqual([]);
  });

  it("works out the new value the normal way, challenge bonus included", () => {
    const boss = bossRedrawing([{ do: "redrawAttack", target: "all" }]);
    const { events } = fight(boss, { challenge: "glassBoss" });
    const redrawn = eventsOfType(events, "attackRedrawn");
    expect(redrawn).toHaveLength(2);
    for (const event of redrawn) {
      expect(event.value).toBe((valueOf(event.name) ?? 0) + 2);
    }
  });

  it("drops what made the old attack stronger", () => {
    const boss = bossRedrawing([
      { do: "strengthenAttacks", amount: 3, target: "all" },
      { do: "redrawAttack", target: "all" },
    ]);
    const { state } = fight(boss);
    for (const attack of Object.values(state.plannedAttacks)) {
      expect(attack.value).toBe(valueOf(attack.name));
    }
  });

  it("reshuffles the discard when the deck runs out, keeping the deck whole", () => {
    const boss = bossRedrawing([{ do: "redrawAttack", target: "all" }]);
    let { state } = fight(boss);
    // Two attacks planned and two redrawn each round: the six-card deck runs out in round 2.
    for (let round = 2; round <= 4; round++) {
      const next = toNextRound(state);
      state = next.state;
      expect(eventsOfType(next.events, "attackRedrawn")).toHaveLength(2);
      expectDeckWhole(state, boss);
    }
  });
});

describe("an ability that redraws shields", () => {
  const pools = {
    shields: {
      fromRound: 2,
      values: { melee: [1, 2, 3, 4], ranged: [5, 6, 7, 8], magic: 9 },
    },
  } satisfies Partial<BossDefinition>;

  it("raises the shields again from the pools", () => {
    const boss = bossRedrawing([{ do: "redrawShields" }], { on: "roundStart" }, pools);
    const { state, events } = toNextRound(fight(boss).state);
    const raised = eventsOfType(events, "shieldsRaised");
    expect(raised).toHaveLength(2);
    const [first, second] = raised;
    // A pool never repeats a value until it is used up.
    expect(second?.shields.melee).not.toBe(first?.shields.melee);
    expect(second?.shields.ranged).not.toBe(first?.shields.ranged);
    expect(second?.shields.magic).toBe(9);
    expect(state.boss.shields).toEqual(second?.shields);
    expect(state.boss.shieldDecks.melee).toHaveLength(2);
  });

  it("adds Iron Shields like the Shield phase does", () => {
    const boss = bossRedrawing([{ do: "redrawShields" }], { on: "roundStart" }, pools);
    const { events } = toNextRound(fight(boss, { challenge: "ironShields" }).state);
    for (const event of eventsOfType(events, "shieldsRaised")) {
      expect(event.shields.magic).toBe(11);
    }
  });

  it("does nothing in a round without shields", () => {
    const boss = bossRedrawing([{ do: "redrawShields" }], { on: "roundStart" }, pools);
    const { state, events } = fight(boss);
    expect(eventsOfType(events, "shieldsRaised")).toEqual([]);
    expect(state.boss.shields).toBeNull();
  });
});
