/** M5 mechanics: difficulty, enrage, boss abilities, hero status tokens and items. */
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
  pass,
  passUntilAttackPhase,
  play,
  rejectionOf,
  run,
  toNextRound,
} from "./testing/fixtures";

function startAt(boss: BossDefinition, difficulty: 0 | 1 | 2 | 3) {
  const game = createGame({ boss, cards: CARDS, seed: "test" });
  return run(game, addDwarfWarrior, addHalflingMage, { type: "startFight", difficulty });
}

describe("difficulty (rulebook p. 10)", () => {
  const scaled = bossWith({
    difficulty: { base: 0.8, perLevel: 0.225 },
    shields: { fromRound: 1, values: { melee: 3, ranged: 5, magic: 7 } },
  });

  it("scales attacks and shields by base + level × perLevel, rounded", () => {
    // Slam 5: × 0.8 = 4 (Beginners), × 1.475 = 7.375 → 7 (Insane).
    expect(startAt(scaled, 0).state.plannedAttacks["hero-1"]?.value).toBe(4);
    const insane = startAt(scaled, 3).state;
    expect(insane.difficulty).toBe(3);
    expect(insane.plannedAttacks["hero-1"]?.value).toBe(7);
    expect(insane.boss.shields).toEqual({ melee: 4, ranged: 7, magic: 10 });
  });

  it("leaves values as written when the boss has no difficulty scaling", () => {
    expect(startAt(bossWith(), 3).state.plannedAttacks["hero-1"]?.value).toBe(5);
  });

  it("refuses a level outside 0–3", () => {
    const game = createGame({ boss: bossWith(), cards: CARDS, seed: 1 });
    const { state } = run(game, addDwarfWarrior, addHalflingMage);
    expect(rejectionOf(state, { type: "startFight", difficulty: 4 as 3 })).toBe("badDifficulty");
  });
});

describe("enrage (rulebook p. 10, 13)", () => {
  const boss = bossWith({ enrage: { round: 2, attackBonus: 2 } });

  it("from the enrage round on, every attack gets the bonus", () => {
    const round1 = fightInActionPhase(boss);
    expect(round1.state.boss.enraged).toBe(false);
    expect(round1.state.plannedAttacks["hero-1"]?.value).toBe(5);

    const round2 = toNextRound(round1.state);
    expect(round2.state.boss.enraged).toBe(true);
    expect(eventsOfType(round2.events, "bossEnraged")).toEqual([{ type: "bossEnraged", round: 2 }]);
    expect(round2.state.plannedAttacks["hero-1"]?.value).toBe(7);

    const round3 = toNextRound(round2.state);
    expect(eventsOfType(round3.events, "bossEnraged")).toEqual([]);
    expect(round3.state.plannedAttacks["hero-2"]?.value).toBe(7);
  });

  it("an enrage ability strengthens attacks already planned this round", () => {
    const early = bossWith({
      enrage: { round: 9, attackBonus: 3 },
      abilities: [
        { name: "Fury", when: { on: "lifeAtMost", percent: 90 }, then: [{ do: "enrage" }] },
      ],
    });
    const { state } = run(fightInActionPhase(early).state, play(CARD.meleeAttack3)); // 30 → 27
    expect(state.boss.enraged).toBe(true);
    expect(state.plannedAttacks["hero-1"]?.value).toBe(8);
  });
});

describe("boss abilities (rulebook p. 9)", () => {
  it("roundStart abilities fire in the rounds they name", () => {
    const boss = bossWith({
      abilities: [
        {
          name: "Stone Skin",
          when: { on: "roundStart", from: 1, every: 2 },
          then: [{ do: "raiseShield", damageType: "melee", amount: 2 }],
        },
        {
          name: "Taunt",
          when: { on: "roundStart", round: 2 },
          then: [{ do: "message", text: "Come closer!" }],
        },
      ],
    });
    const r1 = fightInActionPhase(boss);
    expect(r1.state.boss.shields).toEqual({ melee: 2, ranged: 0, magic: 0 });
    const r2 = toNextRound(r1.state);
    expect(eventsOfType(r2.events, "bossMessage")).toEqual([
      { type: "bossMessage", text: "Come closer!" },
    ]);
    expect(eventsOfType(r2.events, "abilityTriggered").map((e) => e.name)).toEqual(["Taunt"]);
    const r3 = toNextRound(r2.state);
    expect(eventsOfType(r3.events, "abilityTriggered").map((e) => e.name)).toEqual(["Stone Skin"]);
    // Round 3 has regular shields (from round 2) plus the ability's 2 on melee.
    expect(r3.state.boss.shields?.melee).toBe(5);
  });

  it("a life threshold fires once, when life drops to or below the percentage", () => {
    const boss = bossWith({
      abilities: [
        {
          name: "Second Wind",
          when: { on: "lifeAtMost", percent: 50 },
          then: [{ do: "healBoss", amount: 4 }],
        },
      ],
    });
    let { state } = fightInActionPhase(boss);
    // 30 life: 3 + 4 + 3 + 4 = 14 damage → 16 (above 15), then 3 more → 13, heals to 17.
    ({ state } = run(
      state,
      play(CARD.meleeAttack3),
      play(CARD.rangedAttack4),
      play(CARD.meleeAttack3),
      play(CARD.rangedAttack4),
    ));
    expect(state.boss.life).toBe(16);
    const hit = run(state, play(CARD.meleeAttack3));
    expect(eventsOfType(hit.events, "bossHealed")).toEqual([
      { type: "bossHealed", amount: 4, life: 17 },
    ]);
    const again = run(hit.state, play(CARD.rangedAttack4)); // 17 → 13: no second heal
    expect(eventsOfType(again.events, "bossHealed")).toEqual([]);
    expect(again.state.abilitiesUsed).toEqual([0]);
  });

  it("healing never goes above starting life", () => {
    const boss = bossWith({
      abilities: [
        {
          name: "Mend",
          when: { on: "cardPlayed", damageType: "melee" },
          then: [{ do: "healBoss", amount: 10 }],
        },
      ],
    });
    const { state, events } = run(fightInActionPhase(boss).state, play(CARD.meleeAttack3));
    // The reaction fires on the scan, before the card's damage: nothing to heal yet.
    expect(eventsOfType(events, "abilityTriggered")).toHaveLength(1);
    expect(eventsOfType(events, "bossHealed")).toEqual([]);
    expect(state.boss.life).toBe(27);
  });

  it("a reaction targets the hero who played the card", () => {
    const boss = bossWith({
      abilities: [
        {
          name: "Thorns",
          when: { on: "cardPlayed", effect: "attack" },
          then: [
            { do: "giveStatus", status: "paralysis", amount: 1, target: "active" },
            { do: "strengthenAttacks", amount: 1, target: "active" },
            { do: "damageHeroes", amount: 1, target: "active" },
          ],
        },
      ],
    });
    const { state, events } = run(fightInActionPhase(boss).state, play(CARD.meleeAttack3));
    expect(state.heroes[0]?.statuses.paralysis).toBe(1);
    expect(state.heroes[1]?.statuses.paralysis).toBe(0);
    expect(state.plannedAttacks["hero-1"]?.value).toBe(6);
    expect(eventsOfType(events, "heroDamaged")).toEqual([
      { type: "heroDamaged", heroId: "hero-1", amount: 1 },
    ]);
    // A card without an attack doesn't set it off.
    const heal = run(state, play(CARD.healSelf2));
    expect(eventsOfType(heal.events, "abilityTriggered")).toEqual([]);
  });

  it("Anti-Boss-3000 cancels the next reaction ability (p. 11)", () => {
    const boss = bossWith({
      abilities: [
        { name: "Spite", when: { on: "cardPlayed" }, then: [{ do: "message", text: "Grr" }] },
      ],
    });
    const blocker = run(fightInActionPhase(boss).state, play(CARD.antiBoss));
    // The blocking card itself is scanned before its effect, so Spite still answers it.
    expect(eventsOfType(blocker.events, "bossMessage")).toHaveLength(1);
    expect(blocker.state.reactionBlocks).toBe(1);
    const blocked = run(blocker.state, play(CARD.meleeAttack3));
    expect(eventsOfType(blocked.events, "abilityBlocked").map((e) => e.name)).toEqual(["Spite"]);
    expect(eventsOfType(blocked.events, "bossMessage")).toEqual([]);
    expect(blocked.state.reactionBlocks).toBe(0);
  });

  it("shieldBroken abilities fire after the breaking hit", () => {
    const boss = bossWith({
      shields: { fromRound: 1, values: { melee: 3, ranged: 5, magic: 7 } },
      abilities: [
        {
          name: "Rebuild",
          when: { on: "shieldBroken", damageType: "melee" },
          then: [{ do: "raiseShield", damageType: "melee", amount: 1 }],
        },
      ],
    });
    const { state, events } = run(fightInActionPhase(boss).state, play(CARD.meleeAttack3));
    expect(eventsOfType(events, "shieldBroken")).toHaveLength(1);
    expect(state.boss.shields?.melee).toBe(1);
  });

  it("random targets use the seeded RNG, so a replay gives the same hero", () => {
    const boss = bossWith({
      abilities: [
        {
          name: "Curse",
          when: { on: "roundStart" },
          then: [{ do: "giveStatus", status: "curse", amount: 1, target: "random" }],
        },
      ],
    });
    const a = fightInActionPhase(boss).state;
    const b = fightInActionPhase(boss).state;
    expect(a.heroes.map((h) => h.statuses.curse)).toEqual(b.heroes.map((h) => h.statuses.curse));
    expect(a.heroes.reduce((n, h) => n + h.statuses.curse, 0)).toBe(1);
  });
});

describe("hero status tokens (rulebook p. 8, 12–15)", () => {
  it("an attack that hits adds its status tokens to the hero", () => {
    const toAttack = passUntilAttackPhase(fightInActionPhase().state);
    expect(toAttack.state.heroes.map((h) => h.statuses.poison)).toEqual([2, 2]);
  });

  it("a fully protected attack adds no tokens (p. 8)", () => {
    let { state } = fightInActionPhase(
      bossWith({ attacks: [{ name: "Jab", value: 3, effects: [{ status: "fire", amount: 1 }] }] }),
    );
    ({ state } = run(state, play(CARD.protection3), choose("hero-2")));
    ({ state } = passUntilAttackPhase(state));
    expect(state.heroes.map((h) => h.statuses.fire)).toEqual([1, 0]);
  });

  it("the Status phase reminds each hero of their Poison and Fire", () => {
    const boss = bossWith({
      attacks: [
        {
          name: "Scorch",
          value: 2,
          effects: [
            { status: "poison", amount: 1 },
            { status: "fire", amount: 2 },
          ],
        },
      ],
    });
    const { state } = passUntilAttackPhase(fightInActionPhase(boss).state);
    const { events } = run(state, confirm);
    expect(eventsOfType(events, "statusTick")).toEqual([
      { type: "statusTick", heroId: "hero-1", status: "poison", amount: 1 },
      { type: "statusTick", heroId: "hero-1", status: "fire", amount: 2 },
      { type: "statusTick", heroId: "hero-2", status: "poison", amount: 1 },
      { type: "statusTick", heroId: "hero-2", status: "fire", amount: 2 },
    ]);
  });

  it("Panic: playing a hand card removes 1 Panic; items don't (p. 13)", () => {
    let { state } = fightInActionPhase();
    ({ state } = run(state, {
      type: "adjustStatus",
      heroId: "hero-1",
      status: "panic",
      change: 3,
    }));
    ({ state } = run(state, play(CARD.bag)));
    // The Satchel cures 2 of the 3; using an item costs no Panic token, so 1 is left.
    expect(state.heroes[0]?.statuses.panic).toBe(1);
    ({ state } = run(state, {
      type: "adjustStatus",
      heroId: "hero-2",
      status: "panic",
      change: 2,
    }));
    ({ state } = run(state, play(CARD.meleeAttack3)));
    expect(state.heroes[1]?.statuses.panic).toBe(1);
  });

  it("curses are revealed at the start of the next Action phase (p. 13)", () => {
    const boss = bossWith({
      attacks: [{ name: "Hex", value: 1, effects: [{ status: "curse", amount: 1 }] }],
    });
    const r1 = passUntilAttackPhase(fightInActionPhase(boss).state);
    expect(r1.state.heroes[0]?.statuses.curse).toBe(1);
    const r2 = toNextRound(r1.state);
    expect(eventsOfType(r2.events, "cursesRevealed")).toHaveLength(2);
    expect(r2.state.heroes[0]?.statuses.curse).toBe(0);
  });

  it("adjustStatus never goes below 0, and is only allowed during the fight", () => {
    const { state } = fightInActionPhase();
    const down = run(state, { type: "adjustStatus", heroId: "hero-1", status: "fire", change: -3 });
    expect(down.events).toEqual([]);
    const game = createGame({ boss: bossWith(), cards: CARDS, seed: 1 });
    const setup = run(game, addDwarfWarrior).state;
    expect(
      rejectionOf(setup, { type: "adjustStatus", heroId: "hero-1", status: "fire", change: 1 }),
    ).toBe("wrongTime");
  });
});

describe("items (rulebook p. 9, 13)", () => {
  it("using an item is an Action", () => {
    const { state, events } = run(fightInActionPhase().state, play(CARD.potion));
    expect(state.heroes[0]?.actionsLeft).toBe(2);
    expect(eventsOfType(events, "instruction")).toEqual([
      { type: "instruction", heroId: "hero-1", kind: "heal", amount: 8, target: "chosen" },
    ]);
  });

  it("an item with a use limit can be used that often per hero per fight", () => {
    const used = run(fightInActionPhase().state, play(CARD.potion)).state;
    // hero-2 may still use it: the limit is per hero.
    const second = run(used, play(CARD.potion));
    expect(second.state.heroes[1]?.itemsUsed[CARD.potion]).toBe(1);
    // Back to hero-1, who has used it up.
    expect(rejectionOf(second.state, play(CARD.potion))).toBe("itemUsedUp");
  });

  it("Lucky Charm: the top card is free and its Lightning is ignored", () => {
    const charm = run(fightInActionPhase().state, play(CARD.charm));
    expect(charm.state.prompt).toEqual({ kind: "action", heroId: "hero-1" });
    expect(charm.state.heroes[0]?.actionsLeft).toBe(2);
    expect(rejectionOf(charm.state, play(CARD.bag))).toBe("playTopCardFirst");

    const top = run(charm.state, play(CARD.hasteMagic2));
    expect(top.state.heroes[0]?.actionsLeft).toBe(2);
    expect(eventsOfType(top.events, "extraActions")).toEqual([]);
    expect(top.state.prompt).toEqual({ kind: "action", heroId: "hero-2" });
  });

  it("Lucky Charm as the last action still lets the hero play the top card", () => {
    let { state } = fightInActionPhase();
    ({ state } = run(state, pass, pass, pass, pass, play(CARD.charm)));
    expect(state.prompt).toEqual({ kind: "action", heroId: "hero-1" });
    ({ state } = run(state, pass)); // the top card was useless
    expect(state.heroes[0]?.freePlays).toBe(0);
    expect(state.prompt).toEqual({ kind: "action", heroId: "hero-2" });
  });

  it("a cure with a choice to make asks the players instead", () => {
    let { state } = fightInActionPhase();
    ({ state } = run(
      state,
      { type: "adjustStatus", heroId: "hero-1", status: "poison", change: 2 },
      { type: "adjustStatus", heroId: "hero-1", status: "fire", change: 1 },
    ));
    const { events } = run(state, play(CARD.bag));
    expect(eventsOfType(events, "instruction")).toEqual([
      { type: "instruction", heroId: "hero-1", kind: "cureStatus", amount: 2, target: "self" },
    ]);
  });
});
