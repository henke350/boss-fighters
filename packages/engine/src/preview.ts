/**
 * What the boss will do next round, for the seats (our addition, not in the original app). Read
 * from the top of the attack deck; abilities can still change the numbers when the round starts.
 */
import { scaleValue } from "./abilities";
import { attacksOf, CHALLENGE_ATTACK_BONUS, enrageBonus, enrageRound } from "./round";
import type { GameState } from "./state";

export interface PreviewAttack {
  readonly name: string;
  readonly value: number;
  /** A secret attack: the seat shows "?" instead of the value. */
  readonly secret?: true;
}

/** Next round's attack per hero id, or null where the deck runs out and will be reshuffled. */
export function previewAttacks(state: GameState): Record<string, PreviewAttack | null> {
  const boss = state.bossDefinition;
  const deck = [...state.boss.attackDeck];
  const nextRound = state.round + 1;
  const enrageAt = enrageRound(boss, state.rules);
  const enragedRound = state.boss.enraged
    ? state.boss.enragedRound
    : enrageAt !== undefined && nextRound >= enrageAt
      ? nextRound
      : null;
  const enraged = enrageBonus(boss, enragedRound, nextRound);
  const bonus = CHALLENGE_ATTACK_BONUS[state.rules.challenge];

  const preview: Record<string, PreviewAttack | null> = {};
  for (const hero of state.heroes) {
    const index = deck.pop();
    const attack = index === undefined ? undefined : attacksOf(boss, state.boss.unmasked)[index];
    preview[hero.id] = attack
      ? {
          ...(attack.secret ? { secret: true as const } : {}),
          name: attack.name,
          value:
            scaleValue(
              boss,
              state.difficulty,
              attack.value + enraged,
              state.bossStrength,
              attack.difficulty ?? boss.difficulty,
            ) + bonus,
        }
      : null;
  }
  return preview;
}
