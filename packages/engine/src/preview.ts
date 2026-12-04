/**
 * What the boss will do next round, for the seats (our addition, not in the original app). Read
 * from the top of the attack deck; abilities can still change the numbers when the round starts.
 */
import { scaleValue } from "./abilities";
import { attacksOf, CHALLENGE_ATTACK_BONUS, enrageRound } from "./round";
import type { GameState } from "./state";

export interface PreviewAttack {
  readonly name: string;
  readonly value: number;
}

/** Next round's attack per hero id, or null where the deck runs out and will be reshuffled. */
export function previewAttacks(state: GameState): Record<string, PreviewAttack | null> {
  const boss = state.bossDefinition;
  const deck = [...state.boss.attackDeck];
  const nextRound = state.round + 1;
  const enrageAt = enrageRound(boss, state.rules);
  const enraged = state.boss.enraged || (enrageAt !== undefined && nextRound >= enrageAt);
  const bonus =
    (enraged ? (boss.enrage?.attackBonus ?? 0) : 0) + CHALLENGE_ATTACK_BONUS[state.rules.challenge];

  const preview: Record<string, PreviewAttack | null> = {};
  for (const hero of state.heroes) {
    const index = deck.pop();
    const attack = index === undefined ? undefined : attacksOf(boss, state.boss.unmasked)[index];
    preview[hero.id] = attack
      ? {
          name: attack.name,
          value: scaleValue(boss, state.difficulty, attack.value, state.bossStrength) + bonus,
        }
      : null;
  }
  return preview;
}
