/**
 * Reactions that change the card they react to. A `cardPlayed` reaction fires when the card is
 * scanned, before its effects; `weakenCard` and `denyCard` change what those effects do. The
 * original app has the same idea in its `DenyCard` trigger action (docs/ANALYSIS.md §5.2).
 */
import { describe, expect, it } from "vitest";
import type { AbilityAction, BossAbilityDefinition } from "./definitions";
import {
  bossWith,
  CARD,
  choose,
  eventsOfType,
  fightInActionPhase,
  play,
  run,
} from "./testing/fixtures";

function bossReacting(
  then: AbilityAction[],
  when: BossAbilityDefinition["when"] = { on: "cardPlayed" },
) {
  return bossWith({ abilities: [{ name: "Spoilsport", when, then }] });
}

const lifeOf = (boss: ReturnType<typeof bossWith>) => fightInActionPhase(boss).state.boss.life;

describe("a reaction that weakens the card", () => {
  it("takes its amount off the card's Attack before it hits", () => {
    const boss = bossReacting([{ do: "weakenCard", amount: 2 }]);
    const { state, events } = run(fightInActionPhase(boss).state, play(CARD.rangedAttack4));
    // The ranged shield of the test boss is up from round 2, so all 4 − 2 = 2 hit the boss.
    expect(state.boss.life).toBe(lifeOf(boss) - 2);
    expect(eventsOfType(events, "cardWeakened")).toEqual([
      { type: "cardWeakened", heroId: "hero-1", cardId: CARD.rangedAttack4, amount: 2 },
    ]);
  });

  it("never takes an amount below 0", () => {
    const boss = bossReacting([{ do: "weakenCard", amount: 9 }]);
    const { state } = run(fightInActionPhase(boss).state, play(CARD.rangedAttack4));
    expect(state.boss.life).toBe(lifeOf(boss));
  });

  it("weakens Protection too, even when the card waits for a hero to be chosen", () => {
    const boss = bossReacting([{ do: "weakenCard", amount: 2 }], {
      on: "cardPlayed",
      effect: "protection",
    });
    const before = fightInActionPhase(boss).state;
    const { events } = run(before, play(CARD.protection3), choose("hero-1"));
    expect(eventsOfType(events, "attackReduced")).toMatchObject([{ heroId: "hero-1", by: 1 }]);
  });

  it("leaves cards the reaction does not fire on alone", () => {
    const boss = bossReacting([{ do: "weakenCard", amount: 2 }], {
      on: "cardPlayed",
      effect: "protection",
    });
    const { state } = run(fightInActionPhase(boss).state, play(CARD.rangedAttack4));
    expect(state.boss.life).toBe(lifeOf(boss) - 4);
  });
});

describe("a reaction that denies the card", () => {
  it("stops all of the card's effects, but the card and the Action are spent", () => {
    const boss = bossReacting([{ do: "denyCard" }]);
    const before = fightInActionPhase(boss).state;
    const { state, events } = run(before, play(CARD.rangedAttack4));
    expect(state.boss.life).toBe(before.boss.life);
    expect(state.heroes[0]?.actionsLeft).toBe((before.heroes[0]?.actionsLeft ?? 0) - 1);
    expect(eventsOfType(events, "cardDenied")).toEqual([
      { type: "cardDenied", heroId: "hero-1", cardId: CARD.rangedAttack4 },
    ]);
  });

  it("is cancelled by an Anti-Boss-3000 like any reaction", () => {
    const boss = bossReacting([{ do: "denyCard" }], {
      on: "cardPlayed",
      damageType: "ranged",
    });
    const before = fightInActionPhase(boss).state;
    const { state, events } = run(before, play(CARD.antiBoss), play(CARD.rangedAttack4));
    expect(eventsOfType(events, "cardDenied")).toEqual([]);
    expect(state.boss.life).toBe(before.boss.life - 4);
  });
});
