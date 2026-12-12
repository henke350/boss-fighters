/**
 * Persistent shields (like the original app's `BossShield._persistent` flag, docs/ANALYSIS.md
 * §5, BossShield fields): a damaged shield keeps its remaining value into the next round. Only a
 * broken shield (0) is raised fresh, with the usual pool draw, group growth, difficulty and
 * Iron Shields.
 */
import { describe, expect, it } from "vitest";
import { createGame } from "./game";
import type { BossDefinition } from "./definitions";
import {
  CARD,
  CARDS,
  addDwarfWarrior,
  addHalflingMage,
  bossWith,
  eventsOfType,
  fightInActionPhase,
  play,
  run,
  toNextRound,
} from "./testing/fixtures";

const PERSISTENT = bossWith({
  shields: { fromRound: 1, values: { melee: 5, ranged: 3, magic: 7 }, persistent: true },
});

describe("persistent shields", () => {
  it("keeps a damaged shield's remaining value into the next round", () => {
    const { state } = fightInActionPhase(PERSISTENT);
    const hit = run(state, play(CARD.meleeAttack3)).state;
    expect(hit.boss.shields?.melee).toBe(2);
    const next = toNextRound(hit);
    expect(next.state.boss.shields).toEqual({ melee: 2, ranged: 3, magic: 7 });
    expect(eventsOfType(next.events, "shieldsRaised")).toEqual([
      { type: "shieldsRaised", shields: { melee: 2, ranged: 3, magic: 7 } },
    ]);
  });

  it("raises a broken shield fresh", () => {
    const { state } = fightInActionPhase(PERSISTENT);
    const broken = run(state, play(CARD.rangedAttack4)).state;
    expect(broken.boss.shields?.ranged).toBe(0);
    expect(toNextRound(broken).state.boss.shields?.ranged).toBe(3);
  });

  it("does not grow a carried-over shield again with Iron Shields", () => {
    const { state } = run(
      createGame({ boss: PERSISTENT, cards: CARDS, seed: "test" }),
      addDwarfWarrior,
      addHalflingMage,
      { type: "startFight", rules: { challenge: "ironShields" } },
      { type: "chooseStartingHero", heroId: "hero-1" },
    );
    expect(state.boss.shields?.melee).toBe(7);
    const hit = run(state, play(CARD.meleeAttack3)).state;
    expect(toNextRound(hit).state.boss.shields?.melee).toBe(4);
  });

  it("draws from the pool only for a broken shield", () => {
    const pooled: BossDefinition = bossWith({
      shields: {
        fromRound: 1,
        values: { melee: [5, 6, 7], ranged: 3, magic: 0 },
        persistent: true,
      },
    });
    const { state } = fightInActionPhase(pooled);
    const deckBefore = state.boss.shieldDecks.melee.length;
    const first = state.boss.shields?.melee ?? 0;
    const hit = run(state, play(CARD.meleeAttack3)).state;
    const next = toNextRound(hit).state;
    expect(next.boss.shields?.melee).toBe(first - 3);
    expect(next.boss.shieldDecks.melee).toHaveLength(deckBefore);
  });

  it("keeps a type the boss doesn't guard at 0", () => {
    const boss = bossWith({
      shields: { fromRound: 1, values: { melee: 5, ranged: 3, magic: 0 }, persistent: true },
    });
    const next = toNextRound(fightInActionPhase(boss).state).state;
    expect(next.boss.shields?.magic).toBe(0);
  });

  it("without the flag, shields are renewed every round as before", () => {
    const boss = bossWith({ shields: { fromRound: 1, values: { melee: 5, ranged: 3, magic: 7 } } });
    const hit = run(fightInActionPhase(boss).state, play(CARD.meleeAttack3)).state;
    expect(toNextRound(hit).state.boss.shields?.melee).toBe(5);
  });
});
