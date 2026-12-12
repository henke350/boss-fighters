/**
 * Every boss has a locked or a secret attack (owner's rule, 2026-12-12), as the original app's
 * bosses do (docs/ANALYSIS.md §5.8): most of them gain attacks during the fight, and a few hide an
 * attack's strength until it hits. A locked attack must be unlocked by one of the boss's abilities.
 */
import { describe, expect, it } from "vitest";
import { BUILT_IN_BOSSES } from "./index";

describe("every built-in boss", () => {
  it.each(BUILT_IN_BOSSES.map((boss) => [boss.name, boss] as const))(
    "%s has a locked or a secret attack",
    (_name, boss) => {
      const attacks = [...boss.attacks, ...(boss.trueForm?.attacks ?? [])];
      expect(attacks.some((attack) => attack.locked || attack.secret)).toBe(true);
    },
  );

  it.each(BUILT_IN_BOSSES.map((boss) => [boss.name, boss] as const))(
    "%s unlocks every locked attack with an ability",
    (_name, boss) => {
      const unlocked = (boss.abilities ?? []).flatMap((ability) =>
        ability.then.flatMap((action) => (action.do === "unlockAttacks" ? action.attacks : [])),
      );
      const locked = [...boss.attacks, ...(boss.trueForm?.attacks ?? [])].filter((a) => a.locked);
      for (const attack of locked) expect(unlocked).toContain(attack.name);
    },
  );
});
