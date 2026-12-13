/**
 * Card effects found on the original app's cards (docs/ANALYSIS.md §5.10): lowering a boss
 * shield, bonuses for later cards and repeating a card. The cards here are invented test cards.
 */
import { describe, expect, it } from "vitest";
import type { BossDefinition, CardCatalog } from "./definitions";
import { createGame } from "./game";
import {
  addDwarfWarrior,
  addHalflingMage,
  bossWith,
  CARD,
  CARDS,
  choose,
  eventsOfType,
  play,
  rejectionOf,
  run,
  toNextRound,
} from "./testing/fixtures";

const TRAP = 501;
const MELEE_TRAP = 502;
const VENOM = 503;
const MACE = 504;
const SCALE = 505;
const TOTEM = 506;
const SELF_TOTEM = 507;
const AMULET = 508;
const BOLA = 509;
const DOUBLE_MAGIC = 510;
const GUARD = 511;
const ZAP = 512;

const CATALOG: CardCatalog = {
  ...CARDS,
  [TRAP]: { id: TRAP, name: "Trap", kind: "action", effects: [{ kind: "lowerShield", amount: 4 }] },
  [MELEE_TRAP]: {
    id: MELEE_TRAP,
    name: "Melee Trap",
    kind: "action",
    effects: [{ kind: "lowerShield", amount: 1, shield: "melee" }],
  },
  [VENOM]: {
    id: VENOM,
    name: "Venom",
    kind: "action",
    effects: [
      { kind: "lowerShield", amount: 2 },
      { kind: "ifShieldBroken", then: [{ kind: "poisonBoss", amount: 2 }] },
    ],
  },
  [MACE]: {
    id: MACE,
    name: "Mace",
    kind: "action",
    effects: [
      { kind: "attack", damageType: "melee", amount: 4 },
      { kind: "boostNext", element: "protection", amount: 3 },
      { kind: "haste", actions: 1 },
    ],
  },
  [SCALE]: {
    id: SCALE,
    name: "Scale",
    kind: "action",
    effects: [
      { kind: "boostNext", element: "attack", damageType: "magic", amount: 2, every: true },
      { kind: "haste", actions: 1 },
    ],
  },
  [TOTEM]: {
    id: TOTEM,
    name: "Totem",
    kind: "action",
    effects: [
      { kind: "roundBonus", element: "attack", amount: 1, target: "chosen" },
      { kind: "attack", damageType: "melee", amount: 3 },
    ],
  },
  [SELF_TOTEM]: {
    id: SELF_TOTEM,
    name: "Self Totem",
    kind: "action",
    effects: [{ kind: "roundBonus", element: "support", amount: 2, target: "self" }],
  },
  [AMULET]: { id: AMULET, name: "Amulet", kind: "action", effects: [{ kind: "repeatCard" }] },
  [BOLA]: {
    id: BOLA,
    name: "Bola",
    kind: "action",
    effects: [
      { kind: "repeatNext", damageType: "ranged" },
      { kind: "haste", actions: 1 },
    ],
  },
  [DOUBLE_MAGIC]: {
    id: DOUBLE_MAGIC,
    name: "Double Magic",
    kind: "action",
    effects: [
      { kind: "attack", damageType: "magic", amount: 3 },
      { kind: "attack", damageType: "magic", amount: 1 },
    ],
  },
  [GUARD]: {
    id: GUARD,
    name: "Guard",
    kind: "action",
    effects: [
      { kind: "protection", amount: 1 },
      { kind: "protection", amount: 1 },
    ],
  },
  [ZAP]: {
    id: ZAP,
    name: "Zap",
    kind: "action",
    effects: [
      { kind: "attack", damageType: "ranged", amount: 2 },
      { kind: "haste", actions: 1 },
    ],
  },
};

const SHIELDED = bossWith({ shields: { fromRound: 1, values: { melee: 3, ranged: 5, magic: 7 } } });
const NO_SHIELDS = bossWith({ shields: undefined });

function fight(boss: BossDefinition = NO_SHIELDS) {
  const game = createGame({ boss, cards: CATALOG, seed: "test" });
  return run(
    game,
    addDwarfWarrior,
    addHalflingMage,
    { type: "startFight" },
    { type: "chooseStartingHero", heroId: "hero-1" },
  );
}

describe("lowering a boss shield", () => {
  it("asks which shield and lowers it; nothing carries on to the boss", () => {
    const start = fight(SHIELDED);
    const life = start.state.boss.life;
    const asked = run(start.state, play(TRAP));
    expect(asked.state.prompt).toEqual({ kind: "chooseShield", heroId: "hero-1" });

    const lowered = run(asked.state, { type: "chooseShield", damageType: "melee" });
    expect(lowered.state.boss.shields).toEqual({ melee: 0, ranged: 5, magic: 7 });
    expect(lowered.state.boss.life).toBe(life);
    expect(eventsOfType(lowered.events, "shieldBroken")).toEqual([
      { type: "shieldBroken", damageType: "melee" },
    ]);
    expect(lowered.state.heroes[0]?.stats.shieldsBroken).toBe(1);
    expect(lowered.state.prompt).toEqual({ kind: "action", heroId: "hero-2" });
  });

  it("refuses a shield that is already down", () => {
    const start = fight(SHIELDED);
    const broken = run(start.state, play(TRAP), { type: "chooseShield", damageType: "melee" });
    const asked = run(broken.state, play(TRAP));
    expect(rejectionOf(asked.state, { type: "chooseShield", damageType: "melee" })).toBe(
      "noShield",
    );
  });

  it("lowers a named shield without asking, and does nothing without shields", () => {
    const shielded = run(fight(SHIELDED).state, play(MELEE_TRAP));
    expect(shielded.state.boss.shields?.melee).toBe(2);

    const bare = run(fight(NO_SHIELDS).state, play(TRAP));
    expect(eventsOfType(bare.events, "noShieldToLower")).toHaveLength(1);
    expect(bare.state.prompt.kind).toBe("action");
  });

  it("does a card's extra effect only if it broke the shield", () => {
    const start = fight(SHIELDED);
    const missed = run(start.state, play(VENOM), { type: "chooseShield", damageType: "ranged" });
    expect(missed.state.boss.shields?.ranged).toBe(3);
    expect(missed.state.boss.poison).toBe(0);

    const melee = run(missed.state, play(VENOM), { type: "chooseShield", damageType: "melee" });
    expect(melee.state.boss.shields?.melee).toBe(1);
    const broke = run(melee.state, play(VENOM), { type: "chooseShield", damageType: "melee" });
    expect(broke.state.boss.shields?.melee).toBe(0);
    expect(broke.state.boss.poison).toBe(2);
  });
});

describe("a bonus for the next card", () => {
  it("makes the first Protection of the hero's next card stronger", () => {
    const start = fight();
    const maced = run(start.state, play(MACE));
    expect(maced.state.heroes[0]?.nextBoosts).toEqual([{ element: "protection", amount: 3 }]);

    // Guard: two Protections of 1 on hero-2's attack of 5; only the first gets +3.
    const guarded = run(maced.state, play(GUARD), choose("hero-2"), choose("hero-2"));
    expect(guarded.state.plannedAttacks["hero-2"]?.value).toBe(5 - 4 - 1);
    expect(eventsOfType(guarded.events, "nextBoostUsed")).toHaveLength(1);
    expect(guarded.state.heroes[0]?.nextBoosts).toEqual([]);
  });

  it("with every, adds to each matching effect, and not to other damage types", () => {
    const start = fight();
    const life = start.state.boss.life;
    const scaled = run(start.state, play(SCALE), play(DOUBLE_MAGIC));
    expect(scaled.state.boss.life).toBe(life - (3 + 2) - (1 + 2));

    const melee = run(fight().state, play(SCALE), play(CARD.meleeAttack3));
    expect(eventsOfType(melee.events, "nextBoostLost")).toHaveLength(1);
    expect(melee.state.boss.life).toBe(life - 3);
  });

  it("leaves the bonus waiting when the hero uses an item, and ends with the round", () => {
    const start = fight();
    const maced = run(start.state, play(MACE), play(CARD.potion));
    expect(maced.state.heroes[0]?.nextBoosts).toHaveLength(1);
    expect(toNextRound(maced.state).state.heroes[0]?.nextBoosts).toEqual([]);
  });
});

describe("a bonus until the end of the round", () => {
  it("goes to the hero of choice and adds to each of their Attacks this round", () => {
    const start = fight();
    const life = start.state.boss.life;
    // Totem on hero-1 itself: its own Attack 3 already gets +1.
    const totem = run(start.state, play(TOTEM), choose("hero-1"));
    expect(totem.state.heroes[0]?.roundBonuses).toEqual([
      { cardId: TOTEM, element: "attack", amount: 1 },
    ]);
    expect(totem.state.boss.life).toBe(life - 4);

    const max = run(totem.state, play(CARD.meleeAttack3));
    expect(max.state.boss.life).toBe(life - 4 - 3);
    const lisa = run(max.state, play(CARD.meleeAttack3));
    expect(lisa.state.boss.life).toBe(life - 4 - 3 - 4);

    expect(toNextRound(lisa.state).state.heroes[0]?.roundBonuses).toEqual([]);
  });

  it("moves when the same card is played again", () => {
    const start = fight();
    const first = run(start.state, play(TOTEM), choose("hero-1"));
    const moved = run(first.state, play(TOTEM), choose("hero-1"));
    expect(moved.state.heroes[0]?.roundBonuses).toHaveLength(1);

    const toMax = run(moved.state, play(TOTEM), choose("hero-2"));
    expect(toMax.state.heroes[0]?.roundBonuses).toEqual([]);
    expect(toMax.state.heroes[1]?.roundBonuses).toHaveLength(1);
  });

  it("with target self, needs no choice", () => {
    const start = fight();
    const life = start.state.boss.life;
    // hero-1 plays the totem, hero-2 attacks, then hero-1's Support gets +2 and hero-2's not.
    const self = run(start.state, play(SELF_TOTEM), play(CARD.meleeAttack3));
    const support = run(self.state, play(CARD.meleeSupport3));
    expect(support.state.boss.life).toBe(life - 3 - 5);
    const plain = run(support.state, play(CARD.meleeSupport3));
    expect(plain.state.boss.life).toBe(life - 3 - 5 - 3);
  });
});

describe("repeating a card", () => {
  it("replays the last card with an Attack, by anyone, without its Lightning", () => {
    const start = fight();
    const life = start.state.boss.life;
    // hero-1: Zap (ranged 2, Lightning), then the Amulet replays Zap.
    const zapped = run(start.state, play(ZAP));
    const actionsLeft = zapped.state.heroes[0]?.actionsLeft ?? 0;
    const repeated = run(zapped.state, play(AMULET));
    expect(repeated.state.boss.life).toBe(life - 2 - 2);
    expect(eventsOfType(repeated.events, "cardRepeated")).toEqual([
      { type: "cardRepeated", heroId: "hero-1", cardId: ZAP },
    ]);
    expect(eventsOfType(repeated.events, "extraActions")).toEqual([]);
    expect(repeated.state.heroes[0]?.actionsLeft).toBe(actionsLeft - 1);
  });

  it("does nothing when no card with an Attack has been played", () => {
    const repeated = run(fight().state, play(AMULET));
    expect(eventsOfType(repeated.events, "nothingToRepeat")).toHaveLength(1);
  });

  it("plays the next card twice if it has an Attack of the type", () => {
    const start = fight();
    const life = start.state.boss.life;
    const twice = run(start.state, play(BOLA), play(ZAP));
    expect(twice.state.boss.life).toBe(life - 2 - 2);
    // Zap's Lightning counts once.
    expect(eventsOfType(twice.events, "extraActions")).toHaveLength(2);

    const melee = run(fight().state, play(BOLA), play(CARD.meleeAttack3));
    expect(eventsOfType(melee.events, "repeatNextLost")).toHaveLength(1);
    expect(melee.state.boss.life).toBe(life - 3);
  });
});
