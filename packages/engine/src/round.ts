/**
 * The round cycle (rulebook p. 6–8). The app runs phases 1, 2 and 4 by itself; the players
 * confirm the end of phases 4–7 with the check mark.
 */
import { castDraft } from "immer";
import {
  broodBites,
  changeStatus,
  checkAbilities,
  enrage,
  scaleAttack,
  scaleByDifficulty,
} from "./abilities";
import { changeHealth, damageHero, enterPhase, reject, type Ctx } from "./context";
import { reduceBossLife } from "./damage";
import { attacksOf, fullAttackDeck } from "./attackdeck";
import type { BossDefinition, DamageType, ShieldValue } from "./definitions";
import { beginCubeRound, burnEngulfed } from "./cube";
import { cashInDice } from "./dice";
import {
  awaitingLastRoll,
  meltingDown,
  splitInTwo,
  tickMeltdown,
  unsealLastStand,
} from "./laststand";
import { nextInt, shuffle } from "./rng";
import { ACTIONS_PER_ROUND, type ArenaState, type Challenge, type FightRules } from "./state";

/** Extra damage on every boss attack, per challenge (Glass Boss: +2). */
export const CHALLENGE_ATTACK_BONUS: Readonly<Record<Challenge, number>> = {
  none: 0,
  glassBoss: 2,
  ironShields: 0,
  shortFuse: 0,
};

/**
 * The enrage bonus for an attack planned in `round`: attackBonus, plus growth for each round the
 * boss has already been enraged. 0 when it is not enraged. Added before difficulty scaling.
 */
export function enrageBonus(
  boss: BossDefinition,
  enragedRound: number | null,
  round: number,
): number {
  if (enragedRound === null || !boss.enrage) return 0;
  return boss.enrage.attackBonus + (boss.enrage.growth ?? 0) * Math.max(0, round - enragedRound);
}

/** The round the boss enrages: its own enrage round, or round 3 with Short Fuse. */
export function enrageRound(boss: BossDefinition, rules: FightRules): number | undefined {
  const own = boss.enrage?.round;
  if (rules.challenge !== "shortFuse") return own;
  return Math.min(own ?? 3, 3);
}

/** Arena events (our rule), one per round from round 2, never the same twice in a row. */
export const ARENA_EVENTS: readonly ArenaState[] = [
  { name: "Fog", modifiers: { ranged: -1 }, heroDamage: 0 },
  { name: "Tailwind", modifiers: { ranged: 1 }, heroDamage: 0 },
  { name: "Slippery Ground", modifiers: { melee: -1 }, heroDamage: 0 },
  { name: "Mana Surge", modifiers: { magic: 1 }, heroDamage: 0 },
  { name: "Falling Rocks", modifiers: {}, heroDamage: 1 },
  { name: "Calm", modifiers: {}, heroDamage: 0 },
];

/**
 * Phases 1–3 of a round: plan attacks, raise shields, open the Action phase. Round abilities
 * fire once attacks and shields are in place, so they can change them.
 */
export function beginRound(ctx: Ctx, round: number): void {
  ctx.s.round = round;
  ctx.s.reactionsThisRound = [];
  ctx.emit({ type: "roundStarted", round });

  // Enrage starts at its round, before planning, so this round's attacks are already stronger.
  const enrageAt = enrageRound(ctx.boss, ctx.s.rules);
  // A core counting down (our rule): the boss plans no attacks and raises no shields.
  const countdown = meltingDown(ctx.s.boss);
  unsealLastStand(ctx);
  if (enrageAt !== undefined && round >= enrageAt && !countdown) enrage(ctx);

  enterPhase(ctx, "planning");
  if (countdown) ctx.s.plannedAttacks = {};
  else planAttacks(ctx);
  broodBites(ctx);

  const shields = ctx.boss.shields;
  // The halves of a split boss have no shields either.
  if (shields && round >= shields.fromRound && !countdown && !splitInTwo(ctx.s.boss)) {
    enterPhase(ctx, "shield");
    raiseShields(ctx, { keepStanding: true });
  } else {
    ctx.s.boss.shields = null;
  }

  chooseArenaEvent(ctx, round);

  enterPhase(ctx, "action");
  for (const hero of ctx.s.heroes) {
    hero.actionsLeft = ACTIONS_PER_ROUND;
    hero.hunted = false;
    hero.charmed = false;
    // Grabbed by a guard last round (our rule): one action fewer.
    if (hero.grabbed) {
      hero.actionsLeft -= 1;
      ctx.emit({ type: "heroHeld", heroId: hero.id });
    }
    hero.immediateActions = 0;
    hero.freePlays = 0;
    hero.attackBoost = 0;
    hero.attackHeal = false;
    hero.nextBoosts = [];
    hero.roundBonuses = [];
    hero.repeatNext = null;
    // Curses drawn face-down are turned over at the start of the next Action phase (p. 13).
    if (hero.statuses.curse > 0) {
      ctx.emit({ type: "cursesRevealed", heroId: hero.id, amount: hero.statuses.curse });
      changeStatus(ctx, hero.id, "curse", -hero.statuses.curse);
    }
  }
  ctx.s.attackTypesPlayed = [];
  ctx.s.attacksThisRound = [];
  ctx.s.pendingCard = null;
  ctx.s.boss.dice = null;
  beginCubeRound(ctx, round);
  ctx.s.prompt = { kind: "chooseStartingHero" };

  checkAbilities(ctx, { on: "roundStart", round });
  // Round abilities (hunting) have read last round's damage; start counting this round's.
  for (const hero of ctx.s.heroes) hero.damageThisRound = 0;
}

/** From round 2 with arena events on: a new event, never the one it replaces. */
function chooseArenaEvent(ctx: Ctx, round: number): void {
  if (!ctx.s.rules.arenaEvents || round < 2) {
    ctx.s.arena = null;
    return;
  }
  const choices = ARENA_EVENTS.filter((event) => event.name !== ctx.s.arena?.name);
  const [index, rng] = nextInt(ctx.s.rng, 0, choices.length - 1);
  ctx.s.rng = rng;
  const event = choices[index] ?? ARENA_EVENTS[0]!;
  ctx.s.arena = castDraft(event);
  ctx.emit({ type: "arenaEvent", name: event.name });
  if (event.heroDamage > 0) {
    for (const hero of ctx.s.heroes) {
      damageHero(ctx, hero.id, event.heroDamage);
    }
  }
}

/**
 * This round's written shield of one type: the number itself, or the next value of the type's
 * shuffled pool, reshuffling the whole pool once it is used up.
 */
function drawShield(ctx: Ctx, type: DamageType, value: ShieldValue): number {
  if (typeof value === "number") return value;
  const decks = ctx.s.boss.shieldDecks;
  let deck = [...decks[type]];
  if (deck.length === 0) {
    const [shuffled, rng] = shuffle(ctx.s.rng, [...value]);
    ctx.s.rng = rng;
    deck = shuffled;
  }
  const drawn = deck.pop() ?? 0;
  ctx.s.boss.shieldDecks = { ...decks, [type]: deck };
  return drawn;
}

/**
 * Phase 2: raise this round's shields from the boss's written values. `keepStanding` (the Shield
 * phase only) lets persistent shields carry over. The `redrawShields` ability uses it too, so a
 * redraw follows the same rules but raises every shield from scratch.
 */
export function raiseShields(ctx: Ctx, options: { keepStanding?: boolean } = {}): void {
  const shields = ctx.boss.shields;
  if (!shields) return;
  // Iron Shields (our challenge): every shield 2 higher.
  const extra = ctx.s.rules.challenge === "ironShields" ? 2 : 0;
  // Shields grow with the group (our rule): perExtraHero for each hero above two.
  const grown = (shields.perExtraHero ?? 0) * Math.max(0, ctx.s.heroes.length - 2);
  // A shield written as 0 is a type the boss doesn't guard: it stays 0 in a bigger group.
  const shield = (value: number) => scaleByDifficulty(ctx, value === 0 ? 0 : value + grown) + extra;
  // Persistent shields (the original app's `BossShield._persistent`): at the start of a round, a
  // shield still standing from last round carries over as it is, already grown and scaled, so it
  // draws nothing from its pool and gets no second growth or Iron Shields bonus. Only a broken
  // one (0) is raised. A redraw (redrawShields) raises every shield from scratch.
  const standing = options.keepStanding && shields.persistent ? ctx.s.boss.shields : null;
  const raise = (type: DamageType) => {
    const left = standing?.[type] ?? 0;
    return left > 0 ? left : shield(drawShield(ctx, type, shields.values[type]));
  };
  const values = { melee: raise("melee"), ranged: raise("ranged"), magic: raise("magic") };
  ctx.s.boss.shields = values;
  ctx.emit({ type: "shieldsRaised", shields: { ...values } });
}

/** Phase 1: each hero gets one attack from the boss's shuffled attack deck (p. 6). */
function planAttacks(ctx: Ctx): void {
  const drawn: number[] = [];
  ctx.s.plannedAttacks = {};
  for (const hero of ctx.s.heroes) {
    const index = drawAttack(ctx, drawn);
    drawn.push(index);
    ctx.emit({ type: "attackPlanned", heroId: hero.id, ...planAttack(ctx, hero.id, index) });
  }
  settleDiscard(ctx);
}

/**
 * A boss ability changed its mind: the hero's planned attack goes back and a new one is drawn
 * the same way as in the Planning phase. Attacks the other heroes still face this round stay
 * out of a reshuffle, as in planning.
 */
export function redrawAttack(ctx: Ctx, heroId: string): void {
  if (ctx.s.plannedAttacks[heroId] === undefined) return;
  const attacks = attacksOf(ctx.boss, ctx.s.boss.unmasked);
  const held = Object.entries(ctx.s.plannedAttacks)
    .filter(([id]) => id !== heroId)
    .map(([, planned]) => attacks.findIndex((attack) => attack.name === planned.name))
    .filter((index) => index !== -1);
  const index = drawAttack(ctx, held);
  ctx.emit({ type: "attackRedrawn", heroId, ...planAttack(ctx, heroId, index) });
  settleDiscard(ctx);
}

/**
 * Take the top card of the attack deck. An empty deck is first refilled from the discard,
 * leaving out the attacks in `held` (drawn this round and still planned). If that leaves
 * nothing, as with a deck smaller than the group, the held attacks are reused.
 */
function drawAttack(ctx: Ctx, held: readonly number[]): number {
  const boss = ctx.s.boss;
  if (boss.attackDeck.length === 0) {
    const pool = withoutCards(boss.attackDiscard, held);
    const [reshuffled, rng] = shuffle(ctx.s.rng, pool.length > 0 ? pool : [...held]);
    ctx.s.rng = rng;
    boss.attackDeck = reshuffled;
    boss.attackDiscard = [];
  }
  const index = boss.attackDeck.pop();
  if (index === undefined || !attacksOf(ctx.boss, boss.unmasked)[index]) {
    throw new Error(`Boss "${ctx.boss.id}" has no attacks to draw`);
  }
  return index;
}

/**
 * Plan attack `index` against a hero: its written value plus the enrage bonus, scaled by
 * difficulty, plus the challenge bonus. Returns what was planned, for the event.
 */
function planAttack(ctx: Ctx, heroId: string, index: number) {
  const boss = ctx.s.boss;
  const attack = attacksOf(ctx.boss, boss.unmasked)[index];
  if (!attack) throw new Error(`Boss "${ctx.boss.id}" has no attack ${index}`);
  const effects = attack.effects ?? [];
  const enraged = enrageBonus(ctx.boss, boss.enraged ? boss.enragedRound : null, ctx.s.round);
  const value =
    scaleAttack(ctx, attack, attack.value + enraged) +
    CHALLENGE_ATTACK_BONUS[ctx.s.rules.challenge];
  const heal = attack.heal === undefined ? {} : { heal: attack.heal };
  const secret = attack.secret ? { secret: true as const } : {};
  ctx.s.plannedAttacks[heroId] = {
    name: attack.name,
    value,
    effects: castDraft(effects),
    ...heal,
    ...secret,
  };
  return { name: attack.name, value, effects, ...heal, ...secret };
}

/**
 * Attacks drawn this round count as discarded only once drawing is done, so a reshuffle in the
 * middle of drawing can't hand them out again. Invariant: deck + discard = full attack deck.
 */
function settleDiscard(ctx: Ctx): void {
  const boss = ctx.s.boss;
  boss.attackDiscard = withoutCards(
    fullAttackDeck(ctx.boss, boss.unmasked, boss.lockedAttacks),
    boss.attackDeck,
  );
}

/** The cards of `cards` without one copy of each card in `taken`. */
function withoutCards(cards: readonly number[], taken: readonly number[]): number[] {
  const left = [...taken];
  return cards.filter((index) => {
    const at = left.indexOf(index);
    if (at === -1) return true;
    left.splice(at, 1);
    return false;
  });
}

/** Phase 4: every hero takes their remaining boss attack (p. 7–8). */
export function startAttackPhase(ctx: Ctx): void {
  // Normally cashed in with the first card; this covers a round in which nobody could act.
  cashInDice(ctx);
  if (ctx.s.status !== "fighting") return;
  // The boss's last die comes first; the Attack phase runs after it, if the boss returns.
  const stand = ctx.s.boss.lastStand;
  if (stand?.kind === "lastRoll" && awaitingLastRoll(ctx.s.boss)) {
    stand.attackWaiting = true;
    return;
  }
  enterPhase(ctx, "attack");
  if (meltingDown(ctx.s.boss)) {
    tickMeltdown(ctx);
    if (ctx.s.status === "fighting") ctx.s.prompt = { kind: "confirm", phase: "attack" };
    return;
  }
  for (const hero of ctx.s.heroes) {
    const planned = ctx.s.plannedAttacks[hero.id];
    if (planned && planned.value > 0) {
      // Additional effects only apply if the attack was not reduced to 0 (p. 8).
      const effects = planned.effects.map((e) => ({ ...e }));
      ctx.emit({
        type: "heroHit",
        heroId: hero.id,
        attack: planned.name,
        damage: planned.value,
        effects,
      });
      changeHealth(ctx, hero.id, -planned.value);
      for (const effect of effects) {
        const targets = effect.everyone ? ctx.s.heroes.map((h) => h.id) : [hero.id];
        for (const id of targets) changeStatus(ctx, id, effect.status, effect.amount);
      }
      healFromAttack(ctx, planned.heal ?? 0);
    } else {
      ctx.emit({ type: "heroUnharmed", heroId: hero.id });
    }
  }
  unleashCharge(ctx);
  burnEngulfed(ctx);
  grabHeroes(ctx);
  ctx.s.prompt = { kind: "confirm", phase: "attack" };
}

/** An attack that hit gives the boss life back (our rule), never above its starting life. */
function healFromAttack(ctx: Ctx, heal: number): void {
  const boss = ctx.s.boss;
  if (ctx.s.status !== "fighting" || boss.life <= 0) return;
  const amount = Math.max(0, Math.min(heal, boss.startingLife - boss.life));
  if (amount === 0) return;
  boss.life += amount;
  ctx.emit({ type: "bossHealed", amount, life: boss.life });
}

/** A charged attack counts down each Attack phase and hits every hero when it runs out. */
function unleashCharge(ctx: Ctx): void {
  const charge = ctx.s.boss.charge;
  if (!charge) return;
  charge.roundsLeft -= 1;
  if (charge.roundsLeft > 0) return;
  ctx.emit({ type: "chargeUnleashed", name: charge.name, damage: charge.damage });
  for (const hero of ctx.s.heroes) {
    damageHero(ctx, hero.id, charge.damage);
  }
  ctx.s.boss.charge = null;
}

/**
 * Our rule for diving bosses: last round's holds end, then every guard still standing grabs a
 * different hero, chosen at random.
 */
function grabHeroes(ctx: Ctx): void {
  for (const hero of ctx.s.heroes) {
    if (!hero.grabbed) continue;
    hero.grabbed = false;
    ctx.emit({ type: "heroReleased", heroId: hero.id });
  }
  // The boss's young (our rule) bite at the start of the round; they don't grab.
  if (ctx.s.boss.brood) return;
  const standing = ctx.s.boss.guards.filter((guard) => guard.life > 0).length;
  if (standing === 0) return;
  const [order, rng] = shuffle(
    ctx.s.rng,
    ctx.s.heroes.map((hero) => hero.id),
  );
  ctx.s.rng = rng;
  for (const heroId of order.slice(0, standing)) {
    const hero = ctx.s.heroes.find((h) => h.id === heroId);
    if (!hero) continue;
    hero.grabbed = true;
    ctx.emit({ type: "heroGrabbed", heroId });
  }
}

/** The check mark: finish the current phase and run the next one. */
export function confirm(ctx: Ctx): void {
  if (ctx.s.status !== "fighting" || ctx.s.prompt.kind !== "confirm") reject("wrongTime");

  switch (ctx.s.phase) {
    case "attack":
      // Phase 5: Poison on the boss deals 1 damage per token, every round (p. 8, 11).
      enterPhase(ctx, "status");
      if (ctx.s.boss.poison > 0) {
        reduceBossLife(ctx, ctx.s.boss.poison, "poison");
        if (ctx.s.status !== "fighting") return;
      }
      // Heroes: Poison costs 1 health per token (p. 8); Fire makes them draw a card per token
      // and remove it from the fight or discard it and lose 2 health (p. 15). Both happen on the
      // table; the app reminds each hero. Tokens stay (p. 14: Poison until the end of the fight;
      // for Fire the rulebook doesn't say, docs/PLAN.md §11).
      for (const hero of ctx.s.heroes) {
        for (const status of ["poison", "fire"] as const) {
          const amount = hero.statuses[status];
          if (amount <= 0) continue;
          ctx.emit({ type: "statusTick", heroId: hero.id, status, amount });
          // Poison is 1 health per token. Fire is the player's choice, so it stays by hand.
          if (status === "poison") changeHealth(ctx, hero.id, -amount);
        }
      }
      ctx.s.prompt = { kind: "confirm", phase: "status" };
      return;
    case "status":
      enterPhase(ctx, "discard");
      ctx.s.prompt = { kind: "confirm", phase: "discard" };
      return;
    case "discard":
      enterPhase(ctx, "draw");
      ctx.s.prompt = { kind: "confirm", phase: "draw" };
      return;
    case "draw":
      beginRound(ctx, ctx.s.round + 1);
      return;
    default:
      reject("wrongTime");
  }
}

export { attacksOf, fullAttackDeck, lockedAtStart } from "./attackdeck";
