/**
 * The fight recap on the end screen (our addition): what each hero did, and the most valuable
 * hero. Built from the per-hero stats the engine keeps.
 */
import type { GameState } from "@bfc/engine";

export interface HeroRecap {
  readonly heroId: string;
  readonly name: string;
  readonly damage: number;
  readonly cards: number;
  readonly shieldsBroken: number;
  /** e.g. "Iron Club (6)", or null when the hero dealt no damage. */
  readonly bestHit: string | null;
}

export interface Recap {
  readonly rounds: number;
  readonly heroes: readonly HeroRecap[];
  /** The hero who dealt the most damage (ties: more shields broken, then seat order). */
  readonly mvp: string | null;
}

export function recapOf(game: GameState): Recap {
  const heroes = game.heroes.map((hero): HeroRecap => {
    const { damage, cards, shieldsBroken, bestHit } = hero.stats;
    const card = bestHit ? (game.cards[bestHit.cardId]?.name ?? `Card ${bestHit.cardId}`) : null;
    return {
      heroId: hero.id,
      name: hero.name,
      damage,
      cards,
      shieldsBroken,
      bestHit: bestHit && card ? `${card} (${bestHit.damage})` : null,
    };
  });
  const best = heroes.reduce<HeroRecap | null>((top, hero) => {
    if (hero.damage === 0) return top;
    if (!top) return hero;
    if (hero.damage !== top.damage) return hero.damage > top.damage ? hero : top;
    return hero.shieldsBroken > top.shieldsBroken ? hero : top;
  }, null);
  return { rounds: game.round, heroes, mvp: best?.heroId ?? null };
}
