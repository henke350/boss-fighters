/**
 * The sticky boss (our rule, not in the original game): a jelly cube that swallows melee cards
 * and, now and then, a hero.
 *
 * Sticky: after a card with melee damage is played, a die is rolled. On a low face the card still
 * did its damage but stays in the cube: the player puts it on a pile in the middle instead of on
 * their discard pile. Deal enough damage in one round and the cube is shaken: it spits every card
 * out and holds nothing for the rest of that round. A card left inside too long dissolves and is
 * out of the fight. Whatever is still inside when the cube dies is returned.
 *
 * Engulf: the cube swallows a hero, who takes acid damage every Attack phase until the heroes
 * have dealt enough damage to the boss to free them.
 */
import { castDraft } from "immer";
import { damageHero, type Ctx } from "./context";
import type { BossStickyDefinition, CardDefinition } from "./definitions";
import { scaleByDifficulty } from "./abilities";
import { nextInt } from "./rng";
import type { CubeState } from "./state";

/** The die the cube rolls for a melee card. */
export const STICKY_DIE_FACES = 6;

/** Damage the heroes must deal in one round to shake the cube, for this many heroes. */
export function shakeAt(sticky: BossStickyDefinition, heroes: number): number {
  return sticky.shakeAt + (sticky.shakeAtPerExtraHero ?? 0) * Math.max(0, heroes - 2);
}

/** How many faces of the die make a melee card stick right now. */
export function stickyFaces(sticky: BossStickyDefinition, enraged: boolean): number {
  return enraged ? sticky.enragedFaces : sticky.faces;
}

/** The last round in which a card swallowed in `round` can still be shaken loose. */
export function lastRoundInside(sticky: BossStickyDefinition, round: number): number {
  return round + sticky.holdRounds;
}

/** Damage every hero dealt to the boss this round, shields included. */
export function roundDamage(heroes: readonly { readonly damageThisRound: number }[]): number {
  return heroes.reduce((sum, hero) => sum + hero.damageThisRound, 0);
}

/** Does this card deal melee damage? Those are the ones the cube can swallow. */
export function isMeleeCard(card: CardDefinition | undefined): boolean {
  if (card?.kind !== "action" && card?.kind !== "item") return false;
  return card.effects.some(
    (effect) =>
      (effect.kind === "attack" || effect.kind === "support") && effect.damageType === "melee",
  );
}

function emptyCube(): CubeState {
  return { swallowed: [], shaken: false, lastRoll: null, rolls: 0, engulfed: null };
}

/** Round start: yesterday's shake is over, and cards that were inside too long dissolve. */
export function beginCubeRound(ctx: Ctx, round: number): void {
  const sticky = ctx.boss.sticky;
  if (!sticky) return;
  const cube = (ctx.s.boss.cube ??= castDraft(emptyCube()));
  cube.shaken = false;
  cube.lastRoll = null;
  const stand = ctx.s.boss.lastStand;
  if (stand?.kind === "split") {
    for (const half of stand.halves) {
      half.shaken = false;
      half.damageThisRound = 0;
    }
  }
  const kept: typeof cube.swallowed = [];
  for (const held of cube.swallowed) {
    if (lastRoundInside(sticky, held.round) >= round) {
      kept.push(held);
      continue;
    }
    ctx.emit({ type: "cardDissolved", heroId: held.heroId, cardId: held.cardId });
  }
  cube.swallowed = kept;
}

/** Give every swallowed card back to its owner. */
function release(ctx: Ctx, reason: "shaken" | "defeated"): void {
  const cube = ctx.s.boss.cube;
  if (!cube || cube.swallowed.length === 0) return;
  const cards = cube.swallowed.map(({ heroId, cardId }) => ({ heroId, cardId }));
  cube.swallowed = [];
  ctx.emit({ type: "cardsReleased", cards, reason });
}

/** The cube split in two (see laststand.ts): its cards are shared out, a swallowed hero is free. */
export function splitCube(ctx: Ctx): void {
  const cube = ctx.s.boss.cube;
  if (!cube) return;
  cube.swallowed.forEach((held, index) => {
    held.half = index % 2;
  });
  cube.shaken = false;
  const held = cube.engulfed;
  if (held) {
    cube.engulfed = null;
    ctx.emit({ type: "heroFreed", heroId: held.heroId });
  }
}

/** One half gives back the cards it holds. */
export function releaseFromHalf(ctx: Ctx, half: number, reason: "shaken" | "defeated"): void {
  const cube = ctx.s.boss.cube;
  if (!cube) return;
  const mine = cube.swallowed.filter((held) => held.half === half);
  if (mine.length === 0) return;
  cube.swallowed = cube.swallowed.filter((held) => held.half !== half);
  const cards = mine.map(({ heroId, cardId }) => ({ heroId, cardId }));
  ctx.emit({ type: "cardsReleased", cards, reason });
}

/** Damage in one round that shakes one half of a split cube: half the usual, rounded up. */
export function halfShakeAt(sticky: BossStickyDefinition, heroes: number): number {
  return Math.ceil(shakeAt(sticky, heroes) / 2);
}

/**
 * After a card on a split cube: a half that took enough this round is shaken, then the die
 * is rolled for a melee card that hit a half which can still grip.
 */
function afterCardOnHalves(ctx: Ctx, heroId: string, cardId: number): void {
  const sticky = ctx.boss.sticky;
  const cube = ctx.s.boss.cube;
  const stand = ctx.s.boss.lastStand;
  if (!sticky || !cube || stand?.kind !== "split") return;
  const mark = halfShakeAt(sticky, ctx.s.heroes.length);
  stand.halves.forEach((half, index) => {
    if (half.life <= 0 || half.shaken || half.damageThisRound < mark) return;
    half.shaken = true;
    ctx.emit({ type: "halfShaken", half: index });
    releaseFromHalf(ctx, index, "shaken");
  });
  const hit = stand.lastHit === null ? undefined : stand.halves[stand.lastHit];
  if (stand.lastHit === null || !hit || hit.life <= 0 || hit.shaken) return;
  if (!isMeleeCard(ctx.cards[cardId])) return;
  const [face, rng] = nextInt(ctx.s.rng, 1, STICKY_DIE_FACES);
  ctx.s.rng = rng;
  const stuck = face <= stickyFaces(sticky, ctx.s.boss.enraged);
  cube.rolls += 1;
  cube.lastRoll = { face, stuck, heroId, cardId };
  if (stuck) cube.swallowed.push({ heroId, cardId, round: ctx.s.round, half: stand.lastHit });
  ctx.emit({ type: "stickyRolled", heroId, cardId, face, stuck });
}

/** The cube died: everything it still holds comes back. */
export function emptyCubeOnDefeat(ctx: Ctx): void {
  release(ctx, "defeated");
}

/**
 * After a card has fully resolved: shake the cube if this round's damage reached the mark, then
 * roll for the card itself if it was a melee card and the cube can still grip.
 */
export function afterCardOnCube(ctx: Ctx, heroId: string, cardId: number): void {
  const sticky = ctx.boss.sticky;
  const cube = ctx.s.boss.cube;
  if (!sticky || !cube || ctx.s.status !== "fighting") return;
  if (ctx.s.boss.lastStand?.kind === "split") {
    afterCardOnHalves(ctx, heroId, cardId);
    return;
  }

  if (!cube.shaken && roundDamage(ctx.s.heroes) >= shakeAt(sticky, ctx.s.heroes.length)) {
    cube.shaken = true;
    ctx.emit({ type: "cubeShaken" });
    release(ctx, "shaken");
  }
  if (cube.shaken || !isMeleeCard(ctx.cards[cardId])) return;

  const [face, rng] = nextInt(ctx.s.rng, 1, STICKY_DIE_FACES);
  ctx.s.rng = rng;
  const stuck = face <= stickyFaces(sticky, ctx.s.boss.enraged);
  cube.rolls += 1;
  cube.lastRoll = { face, stuck, heroId, cardId };
  if (stuck) cube.swallowed.push({ heroId, cardId, round: ctx.s.round });
  ctx.emit({ type: "stickyRolled", heroId, cardId, face, stuck });
}

/** The cube swallows a hero (ability action). One at a time. */
export function engulf(ctx: Ctx, damage: number, freeAt: number): void {
  const cube = (ctx.s.boss.cube ??= castDraft(emptyCube()));
  if (cube.engulfed || ctx.s.heroes.length === 0) return;
  const [index, rng] = nextInt(ctx.s.rng, 0, ctx.s.heroes.length - 1);
  ctx.s.rng = rng;
  const hero = ctx.s.heroes[index];
  if (!hero) return;
  cube.engulfed = {
    heroId: hero.id,
    damage: scaleByDifficulty(ctx, damage),
    needed: scaleByDifficulty(ctx, freeAt),
    dealt: 0,
  };
  ctx.emit({
    type: "heroEngulfed",
    heroId: hero.id,
    damage: cube.engulfed.damage,
    needed: cube.engulfed.needed,
  });
}

/** Damage to the boss works an engulfed hero free. */
export function engulfDamage(ctx: Ctx, dealt: number): void {
  const cube = ctx.s.boss.cube;
  const held = cube?.engulfed;
  if (!cube || !held || dealt <= 0) return;
  held.dealt = Math.min(held.needed, held.dealt + dealt);
  ctx.emit({ type: "engulfProgress", heroId: held.heroId, dealt: held.dealt, needed: held.needed });
  if (held.dealt < held.needed) return;
  cube.engulfed = null;
  ctx.emit({ type: "heroFreed", heroId: held.heroId });
}

/** Attack phase: a hero still inside the cube takes its acid. */
export function burnEngulfed(ctx: Ctx): void {
  const held = ctx.s.boss.cube?.engulfed;
  if (!held || ctx.s.status !== "fighting") return;
  ctx.emit({ type: "engulfBurn", heroId: held.heroId, damage: held.damage });
  damageHero(ctx, held.heroId, held.damage);
}
