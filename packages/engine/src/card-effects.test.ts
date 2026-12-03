/**
 * Card effects beyond plain damage: a value that grows with the round, a stronger next Attack and
 * life the boss loses past its shields. The cards here are invented test cards.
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
  eventsOfType,
  play,
  rejectionOf,
  run,
  toNextRound,
} from "./testing/fixtures";

const AIMED = 401;
const VEIL = 402;
const HEX = 403;
const TWIN = 404;

const CATALOG: CardCatalog = {
  ...CARDS,
  [AIMED]: {
    id: AIMED,
    name: "Aimed Shot",
    kind: "action",
    effects: [
      { kind: "attack", damageType: "ranged", amount: { round: 1 } },
      { kind: "haste", actions: 1 },
    ],
  },
  [VEIL]: {
    id: VEIL,
    name: "Veil",
    kind: "action",
    effects: [
      { kind: "boostNextAttack", amount: 3 },
      { kind: "haste", actions: 1 },
    ],
  },
  [HEX]: {
    id: HEX,
    name: "Hex",
    kind: "action",
    effects: [{ kind: "bossLosesLife", amount: 2 }, { kind: "blockReaction" }],
  },
  [TWIN]: {
    id: TWIN,
    name: "Twin Strike",
    kind: "action",
    effects: [
      { kind: "attack", damageType: "melee", amount: 2 },
      { kind: "attack", damageType: "magic", amount: 2 },
    ],
  },
};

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

describe("a value that grows with the round", () => {
  it("is the round number: 1 in round 1, 2 in round 2", () => {
    const start = fight();
    const life = start.state.boss.life;
    const round1 = run(start.state, play(AIMED));
    expect(round1.state.boss.life).toBe(life - 1);

    const round2 = run(toNextRound(round1.state).state, play(AIMED));
    expect(round2.state.round).toBe(2);
    expect(round2.state.boss.life).toBe(life - 1 - 2);
  });
});

describe("a stronger next Attack", () => {
  it("adds to the first Attack of the hero's next card, once", () => {
    const start = fight();
    const life = start.state.boss.life;
    const veiled = run(start.state, play(VEIL));
    expect(veiled.state.heroes[0]?.attackBoost).toBe(3);
    expect(eventsOfType(veiled.events, "attackBoostAdded")).toEqual([
      { type: "attackBoostAdded", heroId: "hero-1", amount: 3 },
    ]);

    // Twin Strike: melee 2 + 3, then magic 2 without the boost.
    const struck = run(veiled.state, play(TWIN));
    expect(struck.state.boss.life).toBe(life - 5 - 2);
    expect(struck.state.heroes[0]?.attackBoost).toBe(0);
    expect(eventsOfType(struck.events, "attackBoosted")).toEqual([
      { type: "attackBoosted", heroId: "hero-1", amount: 3 },
    ]);
  });

  it("is lost when the next card has no Attack", () => {
    const start = fight();
    const life = start.state.boss.life;
    const lost = run(start.state, play(VEIL), play(VEIL), play(CARD.healSelf2));
    expect(lost.state.heroes[0]?.attackBoost).toBe(0);
    expect(eventsOfType(lost.events, "attackBoostLost")).toHaveLength(2);
    expect(lost.state.boss.life).toBe(life);
  });

  it("does not make a Support stronger, and is lost on it", () => {
    const start = fight();
    const life = start.state.boss.life;
    // Hero 1 attacks with melee and passes on; hero 2 then plays Veil and a melee Support.
    const after = run(start.state, play(CARD.meleeAttack3), play(VEIL), play(CARD.meleeSupport3));
    expect(after.state.boss.life).toBe(life - 3 - 3);
    expect(after.state.heroes[1]?.attackBoost).toBe(0);
  });

  it("survives an item, which is not a hand card", () => {
    const after = run(fight().state, play(VEIL), play(CARD.bag));
    expect(after.state.heroes[0]?.attackBoost).toBe(3);
    expect(eventsOfType(after.events, "attackBoostLost")).toEqual([]);
  });

  it("does not carry over to the next round", () => {
    const veiled = run(fight().state, play(VEIL));
    expect(toNextRound(veiled.state).state.heroes[0]?.attackBoost).toBe(0);
  });

  it("stays with the hero when the next card is refused", () => {
    // In the air, melee can't reach the boss: the card is refused and nothing is spent.
    const flying = bossWith({
      shields: undefined,
      abilities: [
        {
          name: "Takes Wing",
          when: { on: "roundStart", from: 1 },
          if: { position: "ground" },
          then: [{ do: "takeOff" }],
        },
      ],
    });
    const veiled = run(fight(flying).state, play(VEIL));
    expect(veiled.state.boss.position).toBe("air");
    expect(rejectionOf(veiled.state, play(CARD.meleeAttack3))).toBe("outOfReach");
    expect(veiled.state.heroes[0]?.attackBoost).toBe(3);
  });
});

describe("life the boss loses past its shields", () => {
  const shielded = bossWith({
    shields: { fromRound: 1, values: { melee: 3, ranged: 5, magic: 7 } },
  });

  it("takes the life at once, leaves the shields alone and counts for the hero", () => {
    const start = fight(shielded);
    const life = start.state.boss.life;
    const after = run(start.state, play(HEX));
    expect(after.state.boss.life).toBe(life - 2);
    expect(after.state.boss.shields).toEqual({ melee: 3, ranged: 5, magic: 7 });
    expect(after.state.heroes[0]?.stats.damage).toBe(2);
    expect(after.state.reactionBlocks).toBe(1);
    expect(eventsOfType(after.events, "bossDamaged")).toEqual([
      { type: "bossDamaged", amount: 2, source: "direct", life: life - 2 },
    ]);
  });

  it("wins the fight when it takes the last life", () => {
    const start = fight({ ...shielded, life: { base: 2 } });
    expect(start.state.boss.life).toBe(2);
    const after = run(start.state, play(HEX));
    expect(after.state.status).toBe("won");
    expect(after.state.heroes[0]?.stats.damage).toBe(2);
  });
});
