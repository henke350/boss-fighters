/** The boss's attack deck: which attack list it draws from, and every card in it. */
import type { BossAttackDefinition, BossDefinition } from "./definitions";

/** The attack list a boss uses: its own, or its true form's once it is unmasked (our rule). */
export function attacksOf(
  boss: BossDefinition,
  unmasked: boolean,
): readonly BossAttackDefinition[] {
  return unmasked && boss.trueForm ? boss.trueForm.attacks : boss.attacks;
}

/**
 * Every attack card of a boss, as indices into its attack list (with copies), leaving out the
 * attacks named in `locked`.
 */
export function fullAttackDeck(
  boss: BossDefinition,
  unmasked = false,
  locked: readonly string[] = [],
): number[] {
  return attacksOf(boss, unmasked).flatMap((attack, index) =>
    locked.includes(attack.name) ? [] : Array.from({ length: attack.copies ?? 1 }, () => index),
  );
}

/** The names of the attacks in a list that start locked. */
export function lockedAtStart(attacks: readonly BossAttackDefinition[]): string[] {
  return attacks.filter((attack) => attack.locked).map((attack) => attack.name);
}
