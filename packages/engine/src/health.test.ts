import { describe, expect, it } from "vitest";
import { createGame } from "./game";
import type { BossDefinition } from "./definitions";
import {
  addDwarfWarrior,
  addHalflingMage,
  bossWith,
  CARD,
  CARDS,
  choose,
  confirm,
  eventsOfType,
  fightInActionPhase,
  passUntilAttackPhase,
  play,
  rejectionOf,
  run,
  toNextRound,
} from "./testing/fixtures";

/** A fight with the "health in the app" rule on: Dwarf Warrior (24 health), Halfling Mage (18). */
function tracked(boss: BossDefinition = bossWith()) {
  const game = createGame({ boss, cards: CARDS, seed: "test" });
  return run(
    game,
    addDwarfWarrior,
    addHalflingMage,
    { type: "startFight", rules: { trackHealth: true } },
    { type: "chooseStartingHero", heroId: "hero-1" },
  );
}

const healths = (state: { heroes: readonly { health: number }[] }) =>
  state.heroes.map((hero) => hero.health);

describe("health in the app (our rule, off by default)", () => {
  it("starts every hero at full health", () => {
    expect(healths(tracked().state)).toEqual([24, 18]);
  });

  it("takes boss hits and Poison off by itself", () => {
    // Every hero takes Slam: 5 damage and 2 Poison.
    const attack = passUntilAttackPhase(tracked().state);
    expect(healths(attack.state)).toEqual([19, 13]);
    expect(attack.events).toContainEqual({
      type: "healthChanged",
      heroId: "hero-1",
      change: -5,
      health: 19,
      by: "game",
    });
    // Status phase: 1 health per Poison token.
    const status = run(attack.state, confirm);
    expect(healths(status.state)).toEqual([17, 11]);
  });

  it("takes damage from boss abilities off too", () => {
    const quake = bossWith({
      abilities: [
        {
          name: "Quake",
          when: { on: "roundStart", round: 1 },
          then: [{ do: "damageHeroes", amount: 2, target: "all" }],
        },
      ],
    });
    expect(healths(tracked(quake).state)).toEqual([22, 16]);
  });

  it("a card that costs health takes it from the hero who played it", () => {
    // Blood Oath: Protection 5, then lose 2 health.
    const { state } = run(tracked().state, play(CARD.pact), choose("hero-2"));
    expect(healths(state)).toEqual([22, 18]);
  });

  it("a heal on yourself works, but never above your starting health", () => {
    const full = run(tracked().state, play(CARD.healSelf2));
    expect(healths(full.state)).toEqual([24, 18]);
    expect(eventsOfType(full.events, "healthChanged")).toEqual([]);

    // Round 2: the Dwarf is at 24 - 5 - 2 Poison = 17.
    const round2 = toNextRound(tracked().state).state;
    expect(healths(round2)).toEqual([17, 11]);
    expect(healths(run(round2, play(CARD.healSelf2)).state)).toEqual([19, 11]);
  });

  it("a heal for a hero of choice asks who gets it", () => {
    const round2 = toNextRound(tracked().state).state;
    const asked = run(round2, play(CARD.potion));
    expect(asked.state.prompt).toEqual({ kind: "chooseHero", heroId: "hero-1", reason: "heal" });
    expect(asked.events).toContainEqual({
      type: "awaitingHeroChoice",
      heroId: "hero-1",
      reason: "heal",
    });
    // The Halfling is at 11 of 18: 8 would be too much, so they get 7.
    const healed = run(asked.state, choose("hero-2"));
    expect(healths(healed.state)).toEqual([17, 18]);
    expect(healed.events).toContainEqual({
      type: "healthChanged",
      heroId: "hero-2",
      change: 7,
      health: 18,
      by: "game",
    });
    expect(healed.state.prompt.kind).toBe("action");
  });

  it("the players can correct a hero's health by hand", () => {
    const { state } = tracked();
    const lower = run(state, { type: "adjustHealth", heroId: "hero-1", change: -3 });
    expect(healths(lower.state)).toEqual([21, 18]);
    expect(lower.events).toEqual([
      { type: "healthChanged", heroId: "hero-1", change: -3, health: 21, by: "players" },
    ]);
    // Never above the hero's starting health.
    const higher = run(lower.state, { type: "adjustHealth", heroId: "hero-1", change: 10 });
    expect(healths(higher.state)).toEqual([24, 18]);
    expect(rejectionOf(state, { type: "adjustHealth", heroId: "nobody", change: 1 })).toBe(
      "unknownHero",
    );
  });

  it("at 0 health the hero is down, and the players decide what happens", () => {
    const down = run(tracked().state, { type: "adjustHealth", heroId: "hero-2", change: -30 });
    expect(healths(down.state)).toEqual([24, 0]);
    expect(down.events).toContainEqual({ type: "heroDown", heroId: "hero-2" });
    // The app does not end the fight by itself: the players may have a correction to make.
    expect(down.state.status).toBe("fighting");
  });

  it("without the rule, health is left to the table", () => {
    const { state } = fightInActionPhase();
    expect(state.rules.trackHealth).toBe(false);
    const attack = passUntilAttackPhase(state);
    expect(healths(attack.state)).toEqual([24, 18]);
    expect(eventsOfType(attack.events, "healthChanged")).toEqual([]);
    expect(rejectionOf(state, { type: "adjustHealth", heroId: "hero-1", change: -1 })).toBe(
      "wrongTime",
    );
    // A heal for a hero of choice stays an instruction for the table.
    expect(run(state, play(CARD.potion)).state.prompt.kind).toBe("action");
  });
});
