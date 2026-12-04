/**
 * A boss's last stand (our rule, not in the original game): the first time it reaches 0 life it
 * counts down to an explosion, or stakes its life on one die. Plus the veil that hides a boss's
 * numbers.
 */
import { describe, expect, it } from "vitest";
import type { BossDefinition } from "./definitions";
import type { Command } from "./messages";
import { nextInt, seedRng, type RngState } from "./rng";
import type { GameState } from "./state";
import {
  bossWith,
  CARD,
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

/** Two heroes: a core of 6 life that explodes for 4 in the second Attack phase. */
const golem: BossDefinition = bossWith({
  lastStand: { kind: "meltdown", coreLifePerHero: 3, rounds: 2, damage: 4 },
  abilities: [
    { name: "Stamp", when: { on: "roundStart" }, then: [{ do: "message", text: "Stamp!" }] },
  ],
});

/** Two heroes: comes back with 10 life on a 1 or 2. */
const djinn: BossDefinition = bossWith({
  lastStand: { kind: "lastRoll", returnFaces: 2, returnLifePerHero: 5 },
  enrage: { round: 9, attackBonus: 2 },
  abilities: [{ name: "Dice", when: { on: "roundStart", from: 2 }, then: [{ do: "offerDice" }] }],
});

const rollLast: Command = { type: "rollLastDie" };

function withLife(state: GameState, life: number): GameState {
  return { ...state, boss: { ...state.boss, life } };
}

/** Random numbers whose next die roll shows `face`. */
function rngRolling(face: number): RngState {
  for (let seed = 0; seed < 1000; seed++) {
    const rng = seedRng(seed);
    if (nextInt(rng, 1, 6)[0] === face) return rng;
  }
  throw new Error(`no seed rolls a ${face}`);
}

/** Round 1, hero-1 to act, the boss one Club away from 0 life. */
function oneHitLeft(boss: BossDefinition, life = 2) {
  return withLife(fightInActionPhase(boss).state, life);
}

describe("a core meltdown", () => {
  it("starts instead of the win, and the rest of that hit is lost", () => {
    const { state, events } = run(oneHitLeft(golem), play(CARD.meleeAttack3));
    expect(state.status).toBe("fighting");
    expect(state.boss.life).toBe(0);
    expect(state.boss.lastStand).toMatchObject({
      kind: "meltdown",
      life: 6,
      roundsLeft: 2,
      damage: 4,
    });
    expect(state.boss.shields).toBeNull();
    expect(state.plannedAttacks).toEqual({});
    expect(eventsOfType(events, "meltdownStarted")).toEqual([
      { type: "meltdownStarted", life: 6, rounds: 2, damage: 4 },
    ]);
    expect(eventsOfType(events, "won")).toHaveLength(0);
  });

  it("is defused by destroying the core, with any damage type", () => {
    const started = run(oneHitLeft(golem), play(CARD.meleeAttack3)).state;
    const hit = run(started, play(CARD.rangedAttack4));
    expect(hit.state.boss.lastStand).toMatchObject({ life: 2 });
    expect(hit.state.heroes[1]?.stats.damage).toBe(4);

    const { state, events } = run(hit.state, play(CARD.meleeAttack3));
    expect(state.status).toBe("won");
    expect(eventsOfType(events, "coreDefused")).toHaveLength(1);
    expect(eventsOfType(events, "coreExploded")).toHaveLength(0);
  });

  it("counts down without attacks, shields or abilities, then explodes and the fight is won", () => {
    const started = run(oneHitLeft(golem), play(CARD.meleeAttack3)).state;
    const first = passUntilAttackPhase(started);
    expect(eventsOfType(first.events, "meltdownTick")).toEqual([
      { type: "meltdownTick", roundsLeft: 1 },
    ]);
    expect(eventsOfType(first.events, "heroHit")).toHaveLength(0);

    const round2 = run(first.state, confirm, confirm, confirm, confirm, {
      type: "chooseStartingHero",
      heroId: "hero-1",
    });
    expect(eventsOfType(round2.events, "attackPlanned")).toHaveLength(0);
    expect(eventsOfType(round2.events, "shieldsRaised")).toHaveLength(0);
    expect(eventsOfType(round2.events, "abilityTriggered")).toHaveLength(0);

    const { state, events } = passUntilAttackPhase(round2.state);
    expect(eventsOfType(events, "coreExploded")).toEqual([{ type: "coreExploded", damage: 4 }]);
    expect(eventsOfType(events, "heroDamaged").map((event) => event.amount)).toEqual([4, 4]);
    expect(state.status).toBe("won");
  });

  it("does not happen for a boss without a last stand", () => {
    const { state } = run(oneHitLeft(bossWith()), play(CARD.meleeAttack3));
    expect(state.status).toBe("won");
  });
});

describe("the boss's last die", () => {
  it("waits for the hero who struck the last blow, and nothing else is allowed", () => {
    const { state, events } = run(oneHitLeft(djinn), play(CARD.meleeAttack3));
    expect(state.status).toBe("fighting");
    expect(state.boss.lastStand).toEqual({
      kind: "lastRoll",
      heroId: "hero-1",
      face: null,
      attackWaiting: false,
    });
    expect(eventsOfType(events, "lastRollOffered")).toEqual([
      { type: "lastRollOffered", heroId: "hero-1" },
    ]);
    expect(rejectionOf(state, pass)).toBe("lastRollFirst");
    expect(rejectionOf(state, play(CARD.rangedAttack4))).toBe("lastRollFirst");
    expect(rejectionOf(state, confirm)).toBe("lastRollFirst");
    expect(run(state, { type: "giveUp" }).state.status).toBe("lost");
  });

  it("defeats the boss on a 3 or higher", () => {
    const waiting = run(oneHitLeft(djinn), play(CARD.meleeAttack3)).state;
    const { state, events } = run({ ...waiting, rng: rngRolling(3) }, rollLast);
    expect(state.status).toBe("won");
    expect(eventsOfType(events, "lastDieRolled")).toEqual([
      { type: "lastDieRolled", heroId: "hero-1", face: 3, returns: false },
    ]);
  });

  it("brings the boss back enraged on a 1 or 2, once only", () => {
    const waiting = run(oneHitLeft(djinn), play(CARD.meleeAttack3)).state;
    const { state, events } = run({ ...waiting, rng: rngRolling(2) }, rollLast);
    expect(state.status).toBe("fighting");
    expect(state.boss.life).toBe(10);
    expect(state.boss.enraged).toBe(true);
    expect(eventsOfType(events, "bossReturned")).toEqual([{ type: "bossReturned", life: 10 }]);
    expect(state.prompt).toEqual({ kind: "action", heroId: "hero-2" });
    expect(rejectionOf(state, rollLast)).toBe("wrongTime");

    const again = run(withLife(state, 2), play(CARD.meleeAttack3));
    expect(again.state.status).toBe("won");
  });

  it("does not play the card whose cashed-in pot brought the boss to 0", () => {
    const round2 = toNextRound(fightInActionPhase(djinn).state).state;
    const table: GameState = {
      ...round2,
      boss: {
        ...round2.boss,
        life: 5,
        dice: { pot: 5, rolls: 2, open: true, lastFace: 6, bust: false, cashed: 0 },
      },
    };
    const { state, events } = run(table, play(CARD.meleeAttack3));
    expect(state.boss.lastStand).toMatchObject({ kind: "lastRoll", face: null });
    expect(eventsOfType(events, "cardPlayed")).toHaveLength(0);
    expect(state.heroes[0]?.actionsLeft).toBe(table.heroes[0]?.actionsLeft);
    expect(state.prompt).toEqual({ kind: "action", heroId: "hero-1" });
  });

  it("holds the Attack phase back until the die is rolled", () => {
    let state = fightInActionPhase(djinn).state;
    while (state.heroes.reduce((sum, hero) => sum + hero.actionsLeft, 0) > 1) {
      state = run(state, pass).state;
    }
    const waiting = run(withLife(state, 2), play(CARD.meleeAttack3));
    expect(waiting.state.phase).toBe("action");
    expect(eventsOfType(waiting.events, "heroHit")).toHaveLength(0);
    expect(waiting.state.boss.lastStand).toMatchObject({ attackWaiting: true });

    const { state: after, events } = run({ ...waiting.state, rng: rngRolling(1) }, rollLast);
    expect(after.phase).toBe("attack");
    expect(eventsOfType(events, "heroHit").length).toBeGreaterThan(0);
    expect(after.prompt).toEqual({ kind: "confirm", phase: "attack" });
  });
});

describe("the veil", () => {
  const old: BossDefinition = bossWith({
    abilities: [{ name: "Veil", when: { on: "lifeAtMost", percent: 90 }, then: [{ do: "veil" }] }],
  });

  it("hides the boss's numbers from then on", () => {
    const start = fightInActionPhase(old).state;
    expect(start.boss.veiled).toBe(false);
    const { state, events } = run(start, play(CARD.rangedAttack4));
    expect(state.boss.veiled).toBe(true);
    expect(eventsOfType(events, "bossVeiled")).toHaveLength(1);
  });
});
