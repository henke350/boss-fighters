import type { GameEvent } from "@bfc/engine";
import { describe, expect, it } from "vitest";
import { crackLevel, fullShields, momentsOf } from "./moments";

const shields = (melee: number, ranged: number, magic: number) => ({ melee, ranged, magic });

describe("momentsOf", () => {
  it("names the heal of a charmed hit, or just the charm when she was already at full life", () => {
    const hit = (healed: number): GameEvent[] => [
      { type: "charmedHit", heroId: "hero-1", amount: 3, healed, life: 30 },
    ];
    expect(momentsOf(hit(3), "Succubus").banners).toEqual([
      { text: "Charmed! Succubus heals 3", tone: "ability" },
    ]);
    expect(momentsOf(hit(0), "Succubus").banners).toEqual([{ text: "Charmed!", tone: "ability" }]);
  });

  it("separates shields that broke from shields that only took damage", () => {
    const events: GameEvent[] = [
      { type: "shieldDamaged", damageType: "melee", amount: 2, remaining: 1 },
      { type: "shieldDamaged", damageType: "magic", amount: 3, remaining: 0 },
      { type: "shieldBroken", damageType: "magic" },
      { type: "bossDamaged", amount: 4, source: "magic", life: 20 },
    ];
    const moments = momentsOf(events, "Golem");
    expect(moments.shieldsHit).toEqual(["melee"]);
    expect(moments.shieldsBroken).toEqual(["magic"]);
    expect(moments.bossDamage).toBe(4);
  });

  it("adds up damage per hero from attacks and abilities, ignoring misses", () => {
    const events: GameEvent[] = [
      { type: "heroHit", heroId: "a", attack: "Swipe", damage: 3, effects: [] },
      {
        type: "heroHit",
        heroId: "b",
        attack: "Swipe",
        damage: 0,
        effects: [{ status: "panic", amount: 1 }],
      },
      { type: "heroDamaged", heroId: "a", amount: 2 },
    ];
    const { heroDamage } = momentsOf(events, "Golem");
    expect([...heroDamage]).toEqual([["a", 5]]);
  });

  it("lists banners in the order things happen", () => {
    const events: GameEvent[] = [
      { type: "roundStarted", round: 5 },
      { type: "bossEnraged", round: 5 },
      { type: "abilityTriggered", index: 1, name: "Rumble" },
    ];
    expect(momentsOf(events, "Training Golem").banners).toEqual([
      { text: "Round 5", tone: "round" },
      { text: "Training Golem is enraged!", tone: "rage" },
      { text: "Rumble", tone: "ability" },
    ]);
  });

  it("notices the end of the fight", () => {
    expect(momentsOf([{ type: "won", round: 4 }], "X").ended).toBe("won");
    expect(momentsOf([{ type: "lost", round: 4 }], "X").ended).toBe("lost");
    expect(momentsOf([], "X").ended).toBeNull();
  });
});

describe("fullShields", () => {
  it("remembers the raised values while the shields wear down", () => {
    const raised = fullShields(null, shields(6, 3, 4), [
      { type: "shieldsRaised", shields: shields(6, 3, 4) },
    ]);
    expect(raised).toEqual(shields(6, 3, 4));
    expect(fullShields(raised, shields(2, 3, 0), [])).toEqual(shields(6, 3, 4));
  });

  it("starts again when an ability raises a shield, and forgets when shields go", () => {
    const full = fullShields(shields(6, 3, 4), shields(2, 3, 5), [
      { type: "shieldRaised", damageType: "magic", amount: 2, value: 5 },
    ]);
    expect(full).toEqual(shields(6, 3, 5));
    expect(fullShields(full, null, [])).toBeNull();
  });
});

describe("crackLevel", () => {
  it("cracks more as more of the shield is gone", () => {
    expect(crackLevel(6, 6)).toBe(0);
    expect(crackLevel(5, 6)).toBe(1);
    expect(crackLevel(3, 6)).toBe(2);
    expect(crackLevel(1, 6)).toBe(3);
    expect(crackLevel(0, 6)).toBe(0);
  });
});

describe("charge banners", () => {
  it("announce a charged attack that is stopped or goes off", () => {
    const stopped = momentsOf([{ type: "chargeBroken", name: "Inferno" }], "Ash Wyvern");
    expect(stopped.banners).toEqual([{ text: "Inferno stopped!", tone: "round" }]);
    const fired = momentsOf(
      [{ type: "chargeUnleashed", name: "Inferno", damage: 6 }],
      "Ash Wyvern",
    );
    expect(fired.banners).toEqual([{ text: "Inferno!", tone: "rage" }]);
  });
});

describe("arena banners", () => {
  it("announce the round's arena event", () => {
    expect(momentsOf([{ type: "arenaEvent", name: "Fog" }], "X").banners).toEqual([
      { text: "Fog", tone: "round" },
    ]);
  });
});

describe("dice banners", () => {
  it("announce a pot that was cashed in", () => {
    const cashed = momentsOf([{ type: "diceCashed", amount: 6 }], "X");
    expect(cashed.banners).toEqual([{ text: "Cashed in: 6!", tone: "round" }]);
  });
});

describe("moments of a last stand", () => {
  it("shows a banner for each, and damage to the core shakes the life number", () => {
    const events: GameEvent[] = [
      { type: "meltdownStarted", life: 12, rounds: 2, damage: 6 },
      { type: "coreDamaged", amount: 3, life: 9, source: "ranged" },
      { type: "lastRollOffered", heroId: "hero-1" },
      { type: "bossVeiled" },
    ];
    const moments = momentsOf(events, "Golem");
    expect(moments.bossDamage).toBe(3);
    expect(moments.banners.map((banner) => banner.text)).toEqual([
      "Core Meltdown!",
      "Double or nothing!",
      "Beyond comprehension",
    ]);
  });
});
