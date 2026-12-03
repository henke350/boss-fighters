import type { GameEvent } from "@bfc/engine";
import { describe, expect, it } from "vitest";
import { cuesFor } from "./cues";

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
      { cue: "cardScan", at: 0 },
      { cue: "shieldHit", at: 0 },
      { cue: "shieldBreak", at: 80 },
      { cue: "hitMelee", at: 160 },
      { cue: "bossHurt", at: 280 },
      { cue: "hitMagic", at: 380 },
    ]);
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
