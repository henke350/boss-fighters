/**
 * Card effects for the special cards: conditions, a cure or an action for another hero, a heal
 * by the next Attack, damage equal to the boss attack, and taking over another hero's attack.
 * The cards here are invented test cards.
 */
import { describe, expect, it } from "vitest";
import type { BossDefinition, CardCatalog } from "./definitions";
import { createGame } from "./game";
import {
  addDwarfWarrior,
  addHalflingMage,
  addTrollRogue,
  bossWith,
  CARD,
  CARDS,
  choose,
  eventsOfType,
  pass,
  play,
  rejectionOf,
  run,
} from "./testing/fixtures";

const HARDY = 501;
const SALVE = 502;
const HORN = 503;
const TONIC = 504;
const OWL = 505;
const REVENGE = 506;
const RESCUE = 507;

const CATALOG: CardCatalog = {
  ...CARDS,
  [HARDY]: {
    id: HARDY,
    name: "Hardy Blow",
    kind: "action",
    effects: [
      { kind: "attack", damageType: "melee", amount: 4 },
      {
        kind: "ifHealth",
        atLeast: 15,
        then: [{ kind: "haste", actions: 1 }],
        text: "take 1 more action.",
      },
    ],
  },
  [SALVE]: {
    id: SALVE,
    name: "Salve",
    kind: "action",
    effects: [{ kind: "cureStatus", amount: 2, target: "chosen" }],
  },
  [HORN]: {
    id: HORN,
    name: "War Horn",
    kind: "action",
    effects: [
      { kind: "draw", amount: 3, target: "chosen" },
      { kind: "grantAction", actions: 1 },
    ],
  },
  [TONIC]: {
    id: TONIC,
    name: "Tonic",
    kind: "action",
    effects: [
      { kind: "heal", amount: 5, target: "chosen" },
      { kind: "grantAction", actions: 1 },
    ],
  },
  [OWL]: {
    id: OWL,
    name: "Ember Owl",
    kind: "action",
    effects: [{ kind: "healByNextAttack" }, { kind: "haste", actions: 1 }],
  },
  [REVENGE]: {
    id: REVENGE,
    name: "Revenge",
    kind: "action",
    effects: [
      { kind: "attack", damageType: "ranged", amount: { bossAttack: 1 } },
      { kind: "ifDamage", atLeast: 5, then: [{ kind: "loseHealth", amount: 4 }] },
    ],
  },
  [RESCUE]: {
    id: RESCUE,
    name: "Rescue",
    kind: "action",
    effects: [{ kind: "takeAttack" }],
  },
};

/** Hero-1 Lisa (24 health), hero-2 Max (18), hero-3 Sam (26). Every hero is attacked by Slam 5. */
function fight(options: { boss?: BossDefinition; trackHealth?: boolean; third?: boolean } = {}) {
  const game = createGame({ boss: options.boss ?? bossWith(), cards: CATALOG, seed: "test" });
  return run(
    game,
    addDwarfWarrior,
    addHalflingMage,
    ...(options.third ? [addTrollRogue] : []),
    { type: "startFight", rules: { trackHealth: options.trackHealth === true } },
    { type: "chooseStartingHero", heroId: "hero-1" },
  ).state;
}

const hero = (state: ReturnType<typeof fight>, id: string) => {
  const found = state.heroes.find((h) => h.id === id);
  if (!found) throw new Error(`no ${id}`);
  return found;
};

describe("a condition on the hero's health", () => {
  it("is checked by the app when it keeps the health", () => {
    // Lisa has 24 health: the condition holds, so she gets the extra action.
    const met = run(fight({ trackHealth: true }), play(HARDY));
    expect(met.events).toContainEqual({
      type: "conditionChecked",
      heroId: "hero-1",
      condition: "health",
      atLeast: 15,
      met: true,
    });
    expect(met.state.prompt).toEqual({ kind: "action", heroId: "hero-1" });
    expect(hero(met.state, "hero-1").actionsLeft).toBe(3);

    const low = run(
      fight({ trackHealth: true }),
      { type: "adjustHealth", heroId: "hero-1", change: -10 },
      play(HARDY),
    );
    expect(eventsOfType(low.events, "conditionChecked")[0]?.met).toBe(false);
    expect(low.state.prompt).toEqual({ kind: "action", heroId: "hero-2" });
  });

  it("is left to the players when health is counted on the table", () => {
    const { state, events } = run(fight(), play(HARDY));
    expect(events).toContainEqual({
      type: "note",
      heroId: "hero-1",
      text: "If you now have 15 or more health points: take 1 more action.",
    });
    expect(eventsOfType(events, "conditionChecked")).toEqual([]);
    expect(state.prompt).toEqual({ kind: "action", heroId: "hero-2" });
  });
});

describe("removing status tokens from a hero of choice", () => {
  it("asks who, then removes that hero's tokens", () => {
    const poisoned = run(fight(), {
      type: "adjustStatus",
      heroId: "hero-2",
      status: "poison",
      change: 3,
    });
    const asked = run(poisoned.state, play(SALVE));
    expect(asked.state.prompt).toEqual({ kind: "chooseHero", heroId: "hero-1", reason: "cure" });
    const cured = run(asked.state, choose("hero-2"));
    expect(hero(cured.state, "hero-2").statuses.poison).toBe(1);
    expect(cured.state.prompt).toEqual({ kind: "action", heroId: "hero-2" });
  });
});

describe("giving another hero an action", () => {
  it("lets that hero act right away, then play goes on where it was", () => {
    const asked = run(fight({ third: true }), play(HORN));
    expect(asked.state.prompt).toEqual({
      kind: "chooseHero",
      heroId: "hero-1",
      reason: "grantAction",
    });
    // Sam (hero-3) gets the action although it is not his turn.
    const granted = run(asked.state, choose("hero-3"));
    expect(granted.events).toContainEqual({
      type: "actionGranted",
      heroId: "hero-3",
      by: "hero-1",
      actions: 1,
    });
    expect(granted.state.prompt).toEqual({ kind: "action", heroId: "hero-3" });
    expect(hero(granted.state, "hero-3").actionsLeft).toBe(4);

    // After Sam's action it is Max's turn: the next hero after Lisa, as if nothing happened.
    const after = run(granted.state, play(CARD.meleeAttack3));
    expect(after.state.prompt).toEqual({ kind: "action", heroId: "hero-2" });
    expect(hero(after.state, "hero-3").actionsLeft).toBe(3);
    expect(hero(after.state, "hero-1").actionsLeft).toBe(2);
  });

  it("the hero may pass the given action", () => {
    const granted = run(fight({ third: true }), play(HORN), choose("hero-3"), pass);
    expect(granted.state.prompt).toEqual({ kind: "action", heroId: "hero-2" });
    expect(hero(granted.state, "hero-3").actionsLeft).toBe(3);
  });

  it("given to yourself, it is simply an extra action", () => {
    const { state, events } = run(fight(), play(HORN), choose("hero-1"));
    expect(events).toContainEqual({ type: "extraActions", heroId: "hero-1", actions: 1 });
    expect(state.prompt).toEqual({ kind: "action", heroId: "hero-1" });
    expect(hero(state, "hero-1").actionsLeft).toBe(3);
  });

  it("goes to the hero who was healed by the same card, without asking twice", () => {
    const asked = run(fight({ trackHealth: true, third: true }), play(TONIC));
    expect(asked.state.prompt).toEqual({ kind: "chooseHero", heroId: "hero-1", reason: "heal" });
    const granted = run(asked.state, choose("hero-3"));
    expect(granted.state.prompt).toEqual({ kind: "action", heroId: "hero-3" });
  });

  it("the round still ends when everybody is out of actions", () => {
    let state = run(fight(), play(HORN), choose("hero-2")).state;
    let guard = 0;
    while (state.prompt.kind === "action" && guard++ < 20) state = run(state, pass).state;
    expect(state.prompt).toEqual({ kind: "confirm", phase: "attack" });
    expect(state.heroes.map((h) => h.actionsLeft)).toEqual([0, 0]);
    expect(state.actionReturn).toEqual([]);
  });
});

describe("a heal by the strength of the next Attack", () => {
  it("heals a hero of choice by the Attack's strength", () => {
    const hurt = run(fight({ trackHealth: true }), {
      type: "adjustHealth",
      heroId: "hero-2",
      change: -10,
    });
    const waiting = run(hurt.state, play(OWL));
    expect(waiting.events).toContainEqual({ type: "attackHealAdded", heroId: "hero-1" });
    const asked = run(waiting.state, play(CARD.meleeAttack3));
    expect(asked.state.prompt).toEqual({ kind: "chooseHero", heroId: "hero-1", reason: "heal" });
    const healed = run(asked.state, choose("hero-2"));
    expect(hero(healed.state, "hero-2").health).toBe(11);
    expect(hero(healed.state, "hero-1").attackHeal).toBe(false);
  });

  it("tells the table when health is counted there", () => {
    const { events } = run(fight(), play(OWL), play(CARD.meleeAttack3));
    expect(events).toContainEqual({
      type: "instruction",
      heroId: "hero-1",
      kind: "heal",
      amount: 3,
      target: "chosen",
    });
  });

  it("heals by the weakened Attack's strength, without weakening the heal again", () => {
    const boss = bossWith({
      abilities: [
        {
          name: "Spoilsport",
          when: { on: "cardPlayed", effect: "attack" },
          then: [{ do: "weakenCard", amount: 1 }],
        },
      ],
    });
    // Melee Attack 3, weakened by 1: the Attack and the heal are both 2.
    const table = run(fight({ boss }), play(OWL), play(CARD.meleeAttack3));
    expect(eventsOfType(table.events, "instruction")).toContainEqual({
      type: "instruction",
      heroId: "hero-1",
      kind: "heal",
      amount: 2,
      target: "chosen",
    });
    const hurt = run(fight({ boss, trackHealth: true }), {
      type: "adjustHealth",
      heroId: "hero-2",
      change: -10,
    });
    const healed = run(hurt.state, play(OWL), play(CARD.meleeAttack3), choose("hero-2"));
    expect(hero(healed.state, "hero-2").health).toBe(10);
  });

  it("is lost on a hand card without an Attack", () => {
    const { state, events } = run(fight(), play(OWL), play(CARD.healSelf2));
    expect(events).toContainEqual({ type: "attackHealLost", heroId: "hero-1" });
    expect(hero(state, "hero-1").attackHeal).toBe(false);
  });
});

describe("an Attack as strong as the boss attack on you", () => {
  it("uses what is left of that attack, and checks the damage it dealt", () => {
    // Slam 5 is planned against Lisa: Ranged Attack 5, and 5 or more damage costs 4 health.
    const { state, events } = run(fight({ trackHealth: true }), play(REVENGE));
    expect(eventsOfType(events, "bossDamaged")[0]?.amount).toBe(5);
    expect(eventsOfType(events, "conditionChecked")[0]).toMatchObject({
      condition: "damage",
      met: true,
    });
    expect(hero(state, "hero-1").health).toBe(20);
  });

  it("is weaker after Protection, and then the condition fails", () => {
    const { state, events } = run(
      fight({ trackHealth: true }),
      play(CARD.protection3),
      choose("hero-1"),
      // Max and Lisa alternate: Max passes.
      pass,
      play(REVENGE),
    );
    expect(eventsOfType(events, "bossDamaged")[0]?.amount).toBe(2);
    expect(eventsOfType(events, "conditionChecked")[0]?.met).toBe(false);
    expect(hero(state, "hero-1").health).toBe(24);
  });
});

describe("taking over another hero's boss attack", () => {
  it("cancels your own attack and moves theirs to you", () => {
    const shielded = run(fight(), play(CARD.protection3), choose("hero-2"), pass);
    const asked = run(shielded.state, play(RESCUE));
    expect(asked.state.prompt).toEqual({
      kind: "chooseHero",
      heroId: "hero-1",
      reason: "takeAttack",
    });
    const taken = run(asked.state, choose("hero-2"));
    expect(taken.events).toContainEqual({
      type: "attackTaken",
      heroId: "hero-1",
      fromHeroId: "hero-2",
      attack: { name: "Slam", value: 2 },
    });
    expect(taken.state.plannedAttacks["hero-1"]?.value).toBe(2);
    expect(taken.state.plannedAttacks["hero-2"]).toBeUndefined();
  });

  it("can't be your own attack", () => {
    const asked = run(fight(), play(RESCUE));
    expect(rejectionOf(asked.state, choose("hero-1"))).toBe("notYourself");
  });
});
