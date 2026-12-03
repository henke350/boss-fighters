/** Phase 3, the Action phase: turns, playing cards and resolving their effects (p. 6–7). */
import { castDraft, type Draft } from "immer";
import { changeStatus, checkAbilities } from "./abilities";
import { changeHealth, findHero, reject, resolveValue, type Ctx } from "./context";
import { damageBoss, OUT_OF_REACH, reduceBossLife, type HitResult } from "./damage";
import { STATUS_KINDS, type CardDefinition, type CardEffect, type DamageType } from "./definitions";
import { startAttackPhase } from "./round";
import type { GameState, HeroState } from "./state";

export function chooseStartingHero(ctx: Ctx, heroId: string): void {
  if (ctx.s.status !== "fighting" || ctx.s.prompt.kind !== "chooseStartingHero") {
    reject("wrongTime");
  }
  startTurn(ctx, findHero(ctx, heroId));
}

/**
 * One Action: play a hand card or use an item, by scanning it (p. 6, 9). After a Lucky Charm the
 * next card is the free top card of the draw pile instead: no Action, Lightning ignored (p. 13).
 */
export function playCard(ctx: Ctx, cardId: number): void {
  const hero = currentHero(ctx);
  const card = ctx.cards[cardId] ?? reject("unknownCard");
  if (card.kind !== "action" && card.kind !== "item") reject("notAnActionCard");
  // Our rule: damage that can't reach the boss (and has no guard to hit) is refused, so the
  // card stays in the hand and no action is spent.
  if (cardReach(ctx.s, card) === "blocked") reject("outOfReach");

  const free = hero.freePlays > 0;
  let effects = card.effects;
  if (card.kind === "item") {
    if (free) reject("playTopCardFirst");
    const used = hero.itemsUsed[cardId] ?? 0;
    if (card.usesPerHero !== undefined && used >= card.usesPerHero) reject("itemUsedUp");
    hero.itemsUsed[cardId] = used + 1;
  }
  if (free) {
    hero.freePlays -= 1;
    effects = effects.filter((effect) => effect.kind !== "haste");
  } else {
    spendAction(hero);
  }

  ctx.emit({ type: "cardPlayed", heroId: hero.id, cardId });
  hero.stats.cards += 1;
  ctx.s.currentCard = { heroId: hero.id, cardId, damage: 0, boost: takeBoost(ctx, hero, card) };
  // Panic: discard 1 Panic token after playing a hand card; items don't count (p. 13).
  if (card.kind === "action" && hero.statuses.panic > 0) {
    changeStatus(ctx, hero.id, "panic", -1);
  }
  checkAbilities(ctx, { on: "cardPlayed", card });
  resolveEffects(ctx, hero.id, cardId, effects);
  if (ctx.s.status === "fighting" && !ctx.s.pendingCard) {
    finishAction(ctx, hero.id);
  }
}

/**
 * Where damage of a type lands right now: on the boss, on its guards (it can't reach the boss,
 * but a guard still stands), or nowhere (refused).
 */
export type Reach = "boss" | "guard" | "blocked";

export function reachOf(state: Pick<GameState, "boss">, damageType: DamageType): Reach {
  if (!OUT_OF_REACH[state.boss.position].includes(damageType)) return "boss";
  return state.boss.guards.some((guard) => guard.life > 0) ? "guard" : "blocked";
}

/** The worst reach among a card's Attacks and Supports; "boss" for cards without damage. */
export function cardReach(state: Pick<GameState, "boss">, card: CardDefinition): Reach {
  if (card.kind !== "action" && card.kind !== "item") return "boss";
  let worst: Reach = "boss";
  for (const effect of card.effects) {
    if (effect.kind !== "attack" && effect.kind !== "support") continue;
    const reach = reachOf(state, effect.damageType);
    if (reach === "blocked") return "blocked";
    if (reach === "guard") worst = "guard";
  }
  return worst;
}

export function pass(ctx: Ctx): void {
  const hero = currentHero(ctx);
  // Passing on a free play (e.g. the top card can't be used) only gives up the free card.
  if (hero.freePlays > 0) hero.freePlays -= 1;
  else spendAction(hero);
  ctx.emit({ type: "passed", heroId: hero.id });
  finishAction(ctx, hero.id);
}

/** Answer to a chooseHero prompt: apply the paused effect to that hero, then continue the card. */
export function chooseHero(ctx: Ctx, targetId: string): void {
  const pending = ctx.s.pendingCard;
  if (ctx.s.prompt.kind !== "chooseHero" || !pending) reject("wrongTime");
  findHero(ctx, targetId);

  const [effect, ...rest] = pending.remaining.map((e) => ({ ...e }));
  const { heroId, cardId } = pending;
  ctx.s.pendingCard = null;

  if (effect?.kind === "protection") {
    // Protection reduces the boss attack against the chosen hero, never below 0 (p. 7).
    const planned = ctx.s.plannedAttacks[targetId];
    if (planned) {
      const by = Math.min(resolveValue(ctx, effect.amount), planned.value);
      planned.value -= by;
      ctx.emit({ type: "attackReduced", heroId: targetId, by, remaining: planned.value });
    }
  } else if (effect?.kind === "heal") {
    ctx.emit({
      type: "instruction",
      heroId,
      kind: "heal",
      amount: effect.amount,
      target: "chosen",
    });
    changeHealth(ctx, targetId, effect.amount);
  }

  resolveEffects(ctx, heroId, cardId, rest);
  if (ctx.s.status === "fighting" && !ctx.s.pendingCard) {
    finishAction(ctx, heroId);
  }
}

function currentHero(ctx: Ctx): Draft<HeroState> {
  const prompt = ctx.s.prompt;
  if (ctx.s.status !== "fighting" || prompt.kind !== "action") reject("wrongTime");
  return findHero(ctx, prompt.heroId);
}

function startTurn(ctx: Ctx, hero: Draft<HeroState>): void {
  ctx.s.prompt = { kind: "action", heroId: hero.id };
  ctx.emit({ type: "turnStarted", heroId: hero.id, actionsLeft: hero.actionsLeft });
}

function spendAction(hero: Draft<HeroState>): void {
  hero.actionsLeft -= 1;
  if (hero.immediateActions > 0) hero.immediateActions -= 1;
}

/**
 * After an action: the same hero continues if Lightning gave them an immediate extra action,
 * otherwise play passes clockwise to the next hero with actions left (p. 6–7). When nobody has
 * actions left, the Action phase ends and the boss attacks.
 */
function finishAction(ctx: Ctx, heroId: string): void {
  const heroes = ctx.s.heroes;
  const index = heroes.findIndex((h) => h.id === heroId);
  const current = heroes[index];
  const extraTurn = current && current.immediateActions > 0 && current.actionsLeft > 0;
  if (current && (extraTurn || current.freePlays > 0)) {
    startTurn(ctx, current);
    return;
  }
  for (let step = 1; step <= heroes.length; step++) {
    const next = heroes[(index + step) % heroes.length];
    if (next && next.actionsLeft > 0) {
      startTurn(ctx, next);
      return;
    }
  }
  startAttackPhase(ctx);
}

/** Resolve card effects in order (p. 6). Pauses at an effect that needs the players to choose. */
function resolveEffects(
  ctx: Ctx,
  heroId: string,
  cardId: number,
  effects: readonly CardEffect[],
): void {
  for (let i = 0; i < effects.length; i++) {
    if (ctx.s.status !== "fighting") return;
    const effect = effects[i] as CardEffect;

    if (effect.kind === "protection" || needsHealTarget(ctx, effect)) {
      const reason = effect.kind === "protection" ? "protection" : "heal";
      ctx.s.pendingCard = { heroId, cardId, remaining: castDraft(effects.slice(i)) };
      ctx.s.prompt = { kind: "chooseHero", heroId, reason };
      ctx.emit({ type: "awaitingHeroChoice", heroId, reason });
      return;
    }
    applyEffect(ctx, heroId, effect);
  }
}

/** With health in the app, a heal for a hero of choice needs to know who (our rule). */
function needsHealTarget(ctx: Ctx, effect: CardEffect): boolean {
  return ctx.s.rules.trackHealth && effect.kind === "heal" && effect.target === "chosen";
}

function applyEffect(
  ctx: Ctx,
  heroId: string,
  effect: Exclude<CardEffect, { kind: "protection" }>,
) {
  switch (effect.kind) {
    case "attack": {
      const amount = Math.max(
        0,
        resolveValue(ctx, effect.amount) +
          bonusFor(ctx, effect.damageType) +
          combo(ctx, heroId, effect.damageType) +
          boost(ctx, heroId),
      );
      if (!ctx.s.attackTypesPlayed.includes(effect.damageType)) {
        ctx.s.attackTypesPlayed.push(effect.damageType);
      }
      hitBoss(ctx, heroId, effect.damageType, amount);
      return;
    }
    case "support": {
      // Supports only work after an Attack of the same type this round, by anyone (p. 6).
      if (!ctx.s.attackTypesPlayed.includes(effect.damageType)) {
        ctx.emit({ type: "supportFailed", heroId, damageType: effect.damageType });
        return;
      }
      const amount = Math.max(
        0,
        resolveValue(ctx, effect.amount) + bonusFor(ctx, effect.damageType),
      );
      hitBoss(ctx, heroId, effect.damageType, amount);
      return;
    }
    case "haste": {
      const hero = findHero(ctx, heroId);
      hero.actionsLeft += effect.actions;
      hero.immediateActions += effect.actions;
      ctx.emit({ type: "extraActions", heroId, actions: effect.actions });
      return;
    }
    case "heal":
    case "draw":
      ctx.emit({
        type: "instruction",
        heroId,
        kind: effect.kind,
        amount: effect.amount,
        target: effect.target,
      });
      if (effect.kind === "heal") {
        // A heal for a hero of choice is handled in chooseHero when health is in the app.
        const healed =
          effect.target === "all"
            ? ctx.s.heroes.map((h) => h.id)
            : effect.target === "self"
              ? [heroId]
              : [];
        for (const id of healed) changeHealth(ctx, id, effect.amount);
      }
      return;
    case "loseHealth":
      ctx.emit({
        type: "instruction",
        heroId,
        kind: "loseHealth",
        amount: effect.amount,
        target: "self",
      });
      changeHealth(ctx, heroId, -effect.amount);
      return;
    case "poisonBoss":
      ctx.s.boss.poison += effect.amount;
      ctx.emit({ type: "bossPoisoned", added: effect.amount, total: ctx.s.boss.poison });
      return;
    case "cureStatus":
      cureStatus(ctx, heroId, effect.amount);
      return;
    case "playTopCard": {
      findHero(ctx, heroId).freePlays += 1;
      ctx.emit({ type: "freePlay", heroId });
      return;
    }
    case "blockReaction":
      ctx.s.reactionBlocks += 1;
      ctx.emit({ type: "reactionBlockAdded", heroId, total: ctx.s.reactionBlocks });
      return;
    case "boostNextAttack":
      findHero(ctx, heroId).attackBoost += effect.amount;
      ctx.emit({ type: "attackBoostAdded", heroId, amount: effect.amount });
      return;
    case "bossLosesLife": {
      // Past the shields and whatever the boss's position; it still counts as the hero's damage.
      const dealt = Math.min(effect.amount, ctx.s.boss.life);
      reduceBossLife(ctx, effect.amount, "direct");
      record(ctx, heroId, { dealt, broken: false });
      return;
    }
    case "note":
      ctx.emit({ type: "note", heroId, text: effect.text });
      return;
    default: {
      const unhandled: never = effect;
      throw new Error(`Unhandled card effect: ${JSON.stringify(unhandled)}`);
    }
  }
}

/**
 * Medical Bag: remove up to `amount` of your own status tokens (p. 13). When there is no choice
 * to make (all tokens go, or only one kind is present) the app does it. Otherwise the players
 * pick, and correct the counts by hand (adjustStatus).
 */
function cureStatus(ctx: Ctx, heroId: string, amount: number): void {
  const statuses = findHero(ctx, heroId).statuses;
  const present = STATUS_KINDS.filter((kind) => statuses[kind] > 0);
  const total = present.reduce((sum, kind) => sum + statuses[kind], 0);
  if (total <= amount) {
    for (const kind of present) changeStatus(ctx, heroId, kind, -statuses[kind]);
  } else if (present.length === 1 && present[0]) {
    changeStatus(ctx, heroId, present[0], -amount);
  } else {
    ctx.emit({ type: "instruction", heroId, kind: "cureStatus", amount, target: "self" });
  }
}

/**
 * Extra (or less) damage on one Attack or Support effect of this type (our rules): the boss's
 * weak spot and this round's arena event.
 */
function bonusFor(ctx: Ctx, damageType: DamageType): number {
  const weak = ctx.s.boss.weakSpot;
  const weakBonus = weak && weak.type === damageType ? weak.bonus : 0;
  return weakBonus + (ctx.s.arena?.modifiers[damageType] ?? 0);
}

/**
 * The extra damage a hero saved up for their next Attack (boostNextAttack) moves onto the hand
 * card they play now. Without an Attack on that card it is lost. Items are not hand cards and
 * leave it waiting.
 */
function takeBoost(ctx: Ctx, hero: Draft<HeroState>, card: CardDefinition): number {
  if (card.kind !== "action" || hero.attackBoost === 0) return 0;
  const waiting = hero.attackBoost;
  hero.attackBoost = 0;
  if (card.effects.some((effect) => effect.kind === "attack")) return waiting;
  ctx.emit({ type: "attackBoostLost", heroId: hero.id });
  return 0;
}

/** The current card's extra damage, for its first Attack only. */
function boost(ctx: Ctx, heroId: string): number {
  const current = ctx.s.currentCard;
  if (!current || current.heroId !== heroId || current.boost === 0) return 0;
  const amount = current.boost;
  current.boost = 0;
  ctx.emit({ type: "attackBoosted", heroId, amount });
  return amount;
}

/** Team combos (our rule): +1 when a different hero already attacked with this type this round. */
function combo(ctx: Ctx, heroId: string, damageType: DamageType): number {
  const attacks = ctx.s.attacksThisRound;
  const partner = attacks.some((a) => a.damageType === damageType && a.heroId !== heroId);
  attacks.push({ heroId, damageType });
  if (!ctx.s.rules.teamCombos || !partner) return 0;
  ctx.emit({ type: "combo", heroId, damageType, bonus: 1 });
  return 1;
}

/**
 * A hero's Attack or Support damage. A charmed hero's first hit heals the boss instead (our rule):
 * never above its starting life, and it deals no damage for hunting or the recap.
 */
function hitBoss(ctx: Ctx, heroId: string, damageType: DamageType, amount: number): void {
  const hero = findHero(ctx, heroId);
  if (hero.charmed && amount > 0 && ctx.s.status === "fighting") {
    hero.charmed = false;
    const boss = ctx.s.boss;
    const healed = Math.max(0, Math.min(amount, boss.startingLife - boss.life));
    boss.life += healed;
    ctx.emit({ type: "charmedHit", heroId, amount, healed, life: boss.life });
    return;
  }
  record(ctx, heroId, damageBoss(ctx, damageType, amount));
}

/** Keep the hero's numbers for hunting and the fight recap. */
function record(ctx: Ctx, heroId: string, hit: HitResult): void {
  const hero = ctx.s.heroes.find((h) => h.id === heroId);
  if (!hero) return;
  hero.damageThisRound += hit.dealt;
  hero.stats.damage += hit.dealt;
  if (hit.broken) hero.stats.shieldsBroken += 1;
  const current = ctx.s.currentCard;
  if (!current || current.heroId !== heroId || hit.dealt === 0) return;
  current.damage += hit.dealt;
  const best = hero.stats.bestHit;
  if (!best || current.damage > best.damage) {
    hero.stats.bestHit = { cardId: current.cardId, damage: current.damage };
  }
}
