import type { GameEvent } from "@bfc/engine";
import { describe, expect, it } from "vitest";
import { cardInPlay, cuesFor } from "./cues";
import { hitStyle } from "./hitStyle";

describe("sound cues", () => {
  it("each hit sounds in the rhythm of the damage numbers, the boss groans once", () => {
    const events: GameEvent[] = [
      { type: "cardPlayed", heroId: "hero-1", cardId: 1 },
      { type: "shieldDamaged", damageType: "melee", amount: 3, remaining: 0 },
      { type: "shieldBroken", damageType: "melee" },
      { type: "bossDamaged", amount: 2, source: "melee", life: 20 },
      { type: "bossDamaged", amount: 3, source: "magic", life: 17 },
    ];
    expect(cuesFor(events)).toEqual([
      { cue: "hitMelee", at: 0 },
      { cue: "shieldHit", at: 0 },
      { cue: "shieldBreak", at: 80 },
      { cue: "bossHurt", at: 280 },
      { cue: "hitMagic", at: 380 },
    ]);
  });

  it("a card's hits sound like its weapon or spell, with the plain sound as fallback", () => {
    const names: Record<number, string> = { 1: "Rusty Sword", 2: "Fireball", 3: "Feint" };
    const cards = { nameOf: (id: number) => names[id], inPlay: null };
    const hitBy = (cardId: number, source: "melee" | "magic"): GameEvent[] => [
      { type: "cardPlayed", heroId: "hero-1", cardId },
      { type: "bossDamaged", amount: 2, source, life: 20 },
    ];
    expect(cuesFor(hitBy(1, "melee"), cards)[0]).toEqual({
      cue: "hitBlade",
      at: 0,
      fallback: "hitMelee",
    });
    expect(cuesFor(hitBy(2, "magic"), cards)[0]?.cue).toBe("hitFire");
    expect(cuesFor(hitBy(3, "melee"), cards)[0]).toEqual({ cue: "hitMelee", at: 0 });
  });

  it("a hit that comes after a choice still sounds like the card that was played", () => {
    const played: GameEvent[] = [{ type: "cardPlayed", heroId: "hero-1", cardId: 7 }];
    const later: GameEvent[] = [{ type: "bossDamaged", amount: 2, source: "ranged", life: 9 }];
    const inPlay = cardInPlay(played, null);
    expect(inPlay).toBe(7);
    expect(cuesFor(later, { nameOf: () => "Long Bow", inPlay })[0]?.cue).toBe("hitBow");
    const next: GameEvent[] = [{ type: "turnStarted", heroId: "hero-2", actionsLeft: 3 }];
    expect(cardInPlay(next, inPlay)).toBeNull();
  });

  it("the weapon is heard once when it goes through a shield, and when the shield holds", () => {
    const cards = { nameOf: () => "Iron Club", inPlay: null };
    const events: GameEvent[] = [
      { type: "cardPlayed", heroId: "hero-1", cardId: 1 },
      { type: "shieldDamaged", damageType: "melee", amount: 3, remaining: 0 },
      { type: "bossDamaged", amount: 2, source: "melee", life: 20 },
    ];
    expect(cuesFor(events, cards).map((c) => c.cue)).toEqual(["hitBlunt", "shieldHit", "bossHurt"]);
    expect(cuesFor(events.slice(0, 2), cards).map((c) => c.cue)).toEqual(["hitBlunt", "shieldHit"]);
  });

  it("the scan chime sounds only when the card strikes nothing in the same command", () => {
    const played: GameEvent[] = [{ type: "cardPlayed", heroId: "hero-1", cardId: 1 }];
    const hit: GameEvent = { type: "bossDamaged", amount: 2, source: "melee", life: 20 };
    expect(cuesFor(played).map((c) => c.cue)).toEqual(["cardScan"]);
    expect(cuesFor([...played, hit]).map((c) => c.cue)).toEqual(["hitMelee", "bossHurt"]);
  });

  it("the die rattles, then a coin drops for a good roll or it fizzles for a bust", () => {
    const rolled = (bust: boolean): GameEvent[] => [
      { type: "diceRolled", heroId: "hero-1", face: 3, bust, pot: bust ? 0 : 2, lost: 0 },
    ];
    expect(cuesFor(rolled(false))).toEqual([
      { cue: "diceRoll", at: 0 },
      { cue: "diceGood", at: 900 },
    ]);
    expect(cuesFor(rolled(true)).map((c) => c.cue)).toEqual(["diceRoll", "diceBust"]);
    expect(cuesFor([{ type: "diceCashed", amount: 4 }]).map((c) => c.cue)).toEqual(["diceCashIn"]);
  });

  it("the words in a card's name choose the sound, by damage type", () => {
    expect(hitStyle("Shadow Blade", "melee")).toBe("hitBlade");
    expect(hitStyle("Ritual Dagger", "melee")).toBe("hitDagger");
    expect(hitStyle("Morning Star", "melee")).toBe("hitBlunt");
    expect(hitStyle("Shoulder Ram", "melee")).toBe("hitBody");
    expect(hitStyle("Hand Crossbow", "ranged")).toBe("hitCrossbow");
    expect(hitStyle("Long Bow", "ranged")).toBe("hitBow");
    expect(hitStyle("Magic Slingshot", "ranged")).toBe("hitStone");
    expect(hitStyle("Throwing Axe", "ranged")).toBe("hitThrown");
    expect(hitStyle("Tunnel Blaster", "ranged")).toBe("hitBlast");
    expect(hitStyle("Murder of Crows", "ranged")).toBe("hitBeast");
    expect(hitStyle("Lightning Blade", "magic")).toBe("hitLightning");
    expect(hitStyle("Sunfire", "magic")).toBe("hitFire");
    expect(hitStyle("Energy Drain", "magic")).toBe("hitShadow");
    expect(hitStyle("Spirit Spear", "magic")).toBe("hitSpirit");
    expect(hitStyle("Magic Slingshot", "magic")).toBe("hitArcane");
    expect(hitStyle("Feint", "melee")).toBe("hitMelee");
    expect(hitStyle(undefined, "magic")).toBe("hitMagic");
  });

  it("each hero hit sounds in turn, named by the attack card that hit them", () => {
    const events: GameEvent[] = [
      { type: "phaseStarted", round: 1, phase: "attack" },
      { type: "heroHit", heroId: "hero-1", attack: "Velvet Slap", damage: 3, effects: [] },
      { type: "heroHit", heroId: "hero-2", attack: "Heartbreaker", damage: 6, effects: [] },
    ];
    expect(cuesFor(events)).toEqual([
      { cue: "bossAttack", at: 0, attack: "Velvet Slap" },
      { cue: "bossAttack", at: 420, attack: "Heartbreaker" },
    ]);
  });

  it("a win ends with the boss's defeat sound after the last hit", () => {
    const events: GameEvent[] = [
      { type: "bossDamaged", amount: 3, source: "ranged", life: 0 },
      { type: "won", round: 4 },
    ];
    expect(cuesFor(events).at(-1)).toEqual({ cue: "bossDefeated", at: 220 });
  });

  it("a reaction has its own sound, falling back to the ability sound", () => {
    const events: GameEvent[] = [
      { type: "abilityTriggered", index: 2, name: "Spurned", reaction: true },
    ];
    expect(cuesFor(events)).toEqual([{ cue: "reaction", at: 0, fallback: "bossAbility" }]);
  });

  it("poison, enrage, abilities and healing each have a sound", () => {
    const events: GameEvent[] = [
      { type: "bossDamaged", amount: 2, source: "poison", life: 10 },
      { type: "abilityTriggered", index: 0, name: "Fury" },
      { type: "bossEnraged", round: 3 },
      { type: "bossHealed", amount: 3, life: 13 },
    ];
    expect(cuesFor(events).map((c) => c.cue)).toEqual([
      "poison",
      "bossAbility",
      "bossEnraged",
      "bossHealed",
    ]);
  });

  it("a hit on a tentacle sounds like a hit of its damage type", () => {
    const events: GameEvent[] = [
      { type: "guardDamaged", index: 0, amount: 2, life: 2, damageType: "ranged" },
    ];
    expect(cuesFor(events)).toEqual([{ cue: "hitRanged", at: 0 }]);
  });

  it("burrowing, weak spots, charges, combos and arena events each have a sound", () => {
    const events: GameEvent[] = [
      { type: "arenaEvent", name: "Fog" },
      { type: "bossBurrowed" },
      { type: "weakSpotChosen", damageType: "magic", bonus: 2 },
      { type: "chargeStarted", name: "Inferno", rounds: 2, damage: 6, needed: 10 },
      { type: "combo", heroId: "hero-2", damageType: "melee", bonus: 1 },
      { type: "chargeBroken", name: "Inferno" },
      { type: "bossEmerged", forGood: false },
      { type: "chargeUnleashed", name: "Inferno", damage: 6 },
    ];
    expect(cuesFor(events).map((c) => c.cue)).toEqual([
      "arenaEvent",
      "bossBurrow",
      "weakSpot",
      "chargeStart",
      "combo",
      "chargeBroken",
      "bossEmerge",
      "chargeUnleash",
    ]);
  });

  it("a blown kiss and a charmed hit each have a sound, the hit in the rhythm of the hits", () => {
    const events: GameEvent[] = [
      { type: "heroCharmed", heroId: "hero-2" },
      { type: "charmedHit", heroId: "hero-2", amount: 4, healed: 4, life: 43 },
    ];
    expect(cuesFor(events)).toEqual([
      { cue: "kiss", at: 0 },
      { cue: "charmedHit", at: 0 },
    ]);
  });
});

describe("sounds of a last stand", () => {
  it("the core: alarm when it is exposed, a tick each round, then the blast or the fizzle", () => {
    const names = (events: GameEvent[]) => cuesFor(events).map((c) => c.cue);
    expect(names([{ type: "meltdownStarted", life: 12, rounds: 2, damage: 6 }])).toEqual([
      "meltdownStart",
    ]);
    expect(names([{ type: "meltdownTick", roundsLeft: 1 }])).toEqual(["coreTick"]);
    expect(names([{ type: "coreExploded", damage: 6 }])).toEqual(["coreExplode"]);
    expect(
      names([
        { type: "coreDamaged", amount: 3, life: 0, source: "melee" },
        { type: "coreDefused" },
        { type: "won", round: 4 },
      ]),
    ).toEqual(["hitMelee", "coreDefused", "bossDefeated"]);
  });

  it("the last die: what it decides is heard once the die has landed", () => {
    const rolled = (returns: boolean): GameEvent[] => [
      { type: "lastDieRolled", heroId: "hero-1", face: returns ? 1 : 5, returns },
      returns ? { type: "bossReturned", life: 10 } : { type: "won", round: 3 },
    ];
    expect(cuesFor(rolled(false))).toEqual([
      { cue: "diceRoll", at: 0 },
      { cue: "bossDefeated", at: 900 },
    ]);
    expect(cuesFor(rolled(true))).toEqual([
      { cue: "diceRoll", at: 0 },
      { cue: "bossReturned", at: 900 },
    ]);
  });

  it("the young and the two halves each have their sounds", () => {
    const brood: GameEvent[] = [
      { type: "broodCalled", name: "Hatchling", count: 2, life: 4, bite: 1 },
      { type: "broodBit", heroId: "hero-1", amount: 1 },
      { type: "broodDefeated" },
    ];
    expect(cuesFor(brood).map((c) => c.cue)).toEqual(["broodCalled", "broodBite", "broodDefeated"]);
    const halves: GameEvent[] = [
      { type: "bossSplit", life: 8 },
      { type: "halfDamaged", half: 0, amount: 8, life: 0, source: "ranged" },
      { type: "halfDestroyed", half: 0 },
    ];
    expect(cuesFor(halves).map((c) => c.cue)).toEqual([
      "bossSplit",
      "hitRanged",
      "bossHurt",
      "halfDestroyed",
    ]);
  });

  it("the cave-in and the unmasking each have a sound", () => {
    const events: GameEvent[] = [
      { type: "cavedIn" },
      { type: "bossUnmasked", name: "The Thing Beneath", freed: [] },
    ];
    expect(cuesFor(events).map((c) => c.cue)).toEqual(["caveIn", "unmask"]);
  });
});
