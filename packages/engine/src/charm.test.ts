/**
 * The Succubus's tricks (our rules, not in the original game): charming the hero who hurt her most,
 * and abilities that only fire below some life or while (not) enraged.
 */
import { describe, expect, it } from "vitest";
import type { BossDefinition } from "./definitions";
import type { GameState } from "./state";
import {
  bossWith,
  CARD,
  eventsOfType,
  fightInActionPhase,
  play,
  run,
  toNextRound,
} from "./testing/fixtures";

const withBoss = (state: GameState, boss: Partial<GameState["boss"]>): GameState => ({
  ...state,
  boss: { ...state.boss, ...boss },
});

const kisser: BossDefinition = bossWith({
  shields: undefined,
  abilities: [{ name: "Blown Kiss", when: { on: "roundStart", from: 2 }, then: [{ do: "charm" }] }],
});

/** Round 1: hero-1 deals 4, hero-2 deals 3 (life 30 → 23). Round 2 starts, hero-1 first. */
function charmedRound(): ReturnType<typeof toNextRound> {
  const dealt = run(
    fightInActionPhase(kisser).state,
    play(CARD.rangedAttack4),
    play(CARD.meleeAttack3),
  );
  return toNextRound(dealt.state);
}

describe("charm", () => {
  it("charms the hero who dealt the most damage last round", () => {
    const round2 = charmedRound();
    expect(eventsOfType(round2.events, "heroCharmed")).toEqual([
      { type: "heroCharmed", heroId: "hero-1" },
    ]);
    expect(round2.state.heroes.map((h) => h.charmed)).toEqual([true, false]);
  });

  it("turns the charmed hero's first hit into healing, then the charm is over", () => {
    const round2 = charmedRound();
    expect(round2.state.boss.life).toBe(23);
    const kiss = run(round2.state, play(CARD.meleeAttack3));
    expect(eventsOfType(kiss.events, "charmedHit")).toEqual([
      { type: "charmedHit", heroId: "hero-1", amount: 3, healed: 3, life: 26 },
    ]);
    expect(kiss.state.boss.life).toBe(26);
    expect(kiss.state.heroes[0]?.charmed).toBe(false);
    expect(kiss.state.heroes[0]?.damageThisRound).toBe(0);
    expect(kiss.state.heroes[0]?.stats.damage).toBe(4);

    // The charmed Attack still counts as played, so a melee Support works after it.
    const support = run(kiss.state, play(CARD.meleeSupport3));
    expect(support.state.boss.life).toBe(23);
    // hero-1's next hit is a normal one.
    expect(run(support.state, play(CARD.meleeAttack3)).state.boss.life).toBe(20);
  });

  it("never heals her above her starting life, but the hit is still spent", () => {
    const full = withBoss(charmedRound().state, { life: 30 });
    const kiss = run(full, play(CARD.meleeAttack3));
    expect(eventsOfType(kiss.events, "charmedHit")).toEqual([
      { type: "charmedHit", heroId: "hero-1", amount: 3, healed: 0, life: 30 },
    ]);
    expect(kiss.state.heroes[0]?.charmed).toBe(false);
  });

  it("charms nobody when nobody dealt damage, and wears off when the next round starts", () => {
    const quiet = toNextRound(fightInActionPhase(kisser).state);
    expect(eventsOfType(quiet.events, "heroCharmed")).toEqual([]);
    expect(quiet.state.heroes.some((h) => h.charmed)).toBe(false);

    const round3 = toNextRound(charmedRound().state);
    expect(round3.state.heroes.some((h) => h.charmed)).toBe(false);
  });
});

describe("ability conditions on life and rage", () => {
  const moody: BossDefinition = bossWith({
    shields: undefined,
    abilities: [
      {
        name: "Low",
        when: { on: "roundStart" },
        if: { lifeAtMost: 50 },
        then: [{ do: "message", text: "low" }],
      },
      {
        name: "Calm",
        when: { on: "roundStart" },
        if: { enraged: false },
        then: [{ do: "message", text: "calm" }],
      },
    ],
  });
  const fired = (events: ReturnType<typeof toNextRound>["events"]): string[] =>
    eventsOfType(events, "abilityTriggered").map((e) => e.name);

  it("fires a life condition only at or below that share of her starting life", () => {
    const state = fightInActionPhase(moody).state;
    expect(fired(toNextRound(withBoss(state, { life: 16 })).events)).not.toContain("Low");
    expect(fired(toNextRound(withBoss(state, { life: 15 })).events)).toContain("Low");
  });

  it("fires an enraged condition only while the boss is (not) enraged", () => {
    const state = fightInActionPhase(moody).state;
    expect(fired(toNextRound(state).events)).toContain("Calm");
    expect(fired(toNextRound(withBoss(state, { enraged: true })).events)).not.toContain("Calm");
  });
});
