/**
 * The boss's dice (our rule, not in the original game): a push-your-luck offer at the start of a
 * round. Before the first card, the hero whose turn it is may roll as often as they dare. Every
 * good roll adds more to a pot than the last; every roll is riskier than the last. Cashing in deals the pot to the
 * boss past its shields; a bust loses the pot and strengthens the boss's attacks this round.
 * Rolling costs no Action. The pot is cashed in by itself when the first card is played.
 */
import type { Ctx } from "./context";
import { reduceBossLife } from "./damage";
import { nextInt } from "./rng";
import type { DiceState } from "./state";

/** The first good roll adds this much to the pot. */
export const DICE_POT_FIRST = 2;
/** Every further good roll adds this much more than the one before: 2, 3, 4, 5, 6. */
export const DICE_POT_GROWTH = 1;
/** A bust makes every planned boss attack this much stronger for the round. */
export const DICE_BUST_PENALTY = 2;
/** Enraged, a good roll and a bust both count this many times over. */
export const DICE_ENRAGED_FACTOR = 2;
/** A die has six faces; the nth roll busts on a face of n or lower. */
export const DICE_FACES = 6;
/** No more rolls after this many good ones: the next would bust on every face. */
export const DICE_MAX_ROLLS = DICE_FACES - 1;

/** The boss puts the dice on the table for this round. */
export function offerDice(ctx: Ctx): void {
  ctx.s.boss.dice = { pot: 0, rolls: 0, open: true, lastFace: null, bust: false, cashed: 0 };
  ctx.emit({ type: "diceOffered" });
}

/** How many of the six faces bust the next roll. */
export function bustFaces(dice: Pick<DiceState, "rolls">): number {
  return Math.min(DICE_FACES, dice.rolls + 1);
}

/** May the heroes roll (again) right now? */
export function canRollDice(dice: DiceState | null): boolean {
  return dice !== null && dice.open && dice.rolls < DICE_MAX_ROLLS;
}

/** Is there a pot to cash in right now? */
export function canCashIn(dice: DiceState | null): boolean {
  return dice !== null && dice.open && dice.pot > 0;
}

function factor(ctx: Ctx): number {
  return ctx.s.boss.enraged ? DICE_ENRAGED_FACTOR : 1;
}

/** What the next good roll adds to the pot. */
export function diceGain(dice: Pick<DiceState, "rolls">, enraged: boolean): number {
  const plain = DICE_POT_FIRST + DICE_POT_GROWTH * dice.rolls;
  return plain * (enraged ? DICE_ENRAGED_FACTOR : 1);
}

/** One roll by `heroId`: the pot grows, or it busts and the round's attacks get stronger. */
export function rollDice(ctx: Ctx, heroId: string): void {
  const dice = ctx.s.boss.dice;
  if (!dice) return;
  const [face, rng] = nextInt(ctx.s.rng, 1, DICE_FACES);
  ctx.s.rng = rng;
  dice.lastFace = face;

  if (face > bustFaces(dice)) {
    dice.pot += diceGain(dice, ctx.s.boss.enraged);
    dice.rolls += 1;
    ctx.emit({ type: "diceRolled", heroId, face, bust: false, pot: dice.pot, lost: 0 });
    return;
  }

  const lost = dice.pot;
  dice.pot = 0;
  dice.open = false;
  dice.bust = true;
  ctx.emit({ type: "diceRolled", heroId, face, bust: true, pot: 0, lost });
  const by = DICE_BUST_PENALTY * factor(ctx);
  for (const hero of ctx.s.heroes) {
    const planned = ctx.s.plannedAttacks[hero.id];
    if (!planned || planned.value <= 0) continue;
    planned.value += by;
    ctx.emit({ type: "attackStrengthened", heroId: hero.id, by, value: planned.value });
  }
}

/**
 * Close the dice for this round and deal the pot, if any, to the boss. Called when a hero cashes
 * in, and before the first card of the round resolves so a pot is never forgotten.
 */
export function cashInDice(ctx: Ctx): void {
  const dice = ctx.s.boss.dice;
  if (!dice || !dice.open) return;
  dice.open = false;
  const amount = dice.pot;
  if (amount === 0) return;
  dice.pot = 0;
  dice.cashed = amount;
  ctx.emit({ type: "diceCashed", amount });
  reduceBossLife(ctx, amount, "direct");
}
