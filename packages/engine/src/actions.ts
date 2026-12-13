/** Phase 3, the Action phase: turns, playing cards and resolving their effects (p. 6–7). */
import { castDraft, type Draft } from "immer";
import { changeStatus, checkAbilities } from "./abilities";
import { changeHealth, findHero, reject, resolveValue, type Ctx } from "./context";
import {
  broodStanding,
  damageBoss,
  lowerShield,
  OUT_OF_REACH,
  reduceBossLife,
  standingShields,
  type HitResult,
} from "./damage";
import {
  STATUS_KINDS,
  type BoostedElement,
  type CardDefinition,
  type CardEffect,
  type DamageType,
  type ValueDef,
} from "./definitions";
import { afterCardOnCube } from "./cube";
import { canCashIn, canRollDice, cashInDice, rollDice } from "./dice";
import { awaitingLastRoll, meltingDown, splitInTwo, unsealLastStand } from "./laststand";
import { startAttackPhase } from "./round";
import type { CardBoost, GameState, HeroChoiceReason, HeroState } from "./state";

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
  // A pot on the boss's dice is cashed in before the first card of the round does anything.
  cashInDice(ctx);
  // The pot ended the fight, or brought the boss to its last die: this card is not played.
  if (ctx.s.status !== "fighting" || awaitingLastRoll(ctx.s.boss)) return;
  unsealLastStand(ctx);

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
  const repeats = takeRepeatNext(ctx, hero, card);
  ctx.s.currentCard = {
    heroId: hero.id,
    cardId,
    damage: 0,
    boost: takeBoost(ctx, hero, card),
    boosts: castDraft(takeNextBoosts(ctx, hero, card)),
    heals: takeAttackHeal(ctx, hero, card),
    chosenHeroId: null,
  };
  // repeatCard replays the last card with an Attack.
  if (card.effects.some((effect) => effect.kind === "attack")) ctx.s.lastAttackCardId = cardId;
  // Panic: discard 1 Panic token after playing a hand card; items don't count (p. 13).
  if (card.kind === "action" && hero.statuses.panic > 0) {
    changeStatus(ctx, hero.id, "panic", -1);
  }
  checkAbilities(ctx, { on: "cardPlayed", card });
  // A reaction may have denied the card before it does anything.
  // (A weakened card loses the amount as each effect resolves, see cardAmount.)
  if (ctx.s.currentCard?.denied) effects = [];
  // repeatNext: the card resolves twice. It is the last card with an Attack, so replaying
  // that one is replaying this card.
  if (repeats && effects.length > 0) effects = [...effects, { kind: "repeatCard" }];
  continueCard(ctx, hero.id, cardId, effects);
}

/** Resolve a card's (remaining) effects; once nothing waits for a choice, the action is done. */
function continueCard(
  ctx: Ctx,
  heroId: string,
  cardId: number,
  effects: readonly CardEffect[],
): void {
  resolveEffects(ctx, heroId, cardId, effects);
  if (ctx.s.status === "fighting" && !ctx.s.pendingCard) {
    afterCardOnCube(ctx, heroId, cardId);
    finishAction(ctx, heroId);
  }
}

/**
 * Where damage of a type lands right now: on the boss, on its guards (it can't reach the boss,
 * but a guard still stands), or nowhere (refused).
 */
export type Reach = "boss" | "guard" | "blocked";

export function reachOf(state: Pick<GameState, "boss">, damageType: DamageType): Reach {
  // A core or two halves can always be hit; the boss's young take every hit themselves.
  if (meltingDown(state.boss) || splitInTwo(state.boss)) return "boss";
  if (broodStanding(state.boss)) return "guard";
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

/**
 * Roll the boss's dice (our rule, see dice.ts): the hero whose turn it is, before the first card
 * of the round, as often as they dare. Costs no Action.
 */
export function rollBossDice(ctx: Ctx): void {
  const hero = currentHero(ctx);
  if (!canRollDice(ctx.s.boss.dice)) reject("noDice");
  rollDice(ctx, hero.id);
}

/** Stop rolling and deal the pot to the boss (our rule, see dice.ts). */
export function cashInBossDice(ctx: Ctx): void {
  currentHero(ctx);
  if (!canCashIn(ctx.s.boss.dice)) reject("noDice");
  cashInDice(ctx);
}

export function pass(ctx: Ctx): void {
  const hero = currentHero(ctx);
  cashInDice(ctx);
  if (ctx.s.status !== "fighting" || awaitingLastRoll(ctx.s.boss)) return;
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
  if (ctx.s.currentCard) ctx.s.currentCard.chosenHeroId = targetId;

  if (effect?.kind === "protection") {
    // Protection reduces the boss attack against the chosen hero, never below 0 (p. 7).
    const strength = cardAmount(ctx, effect.amount, heroId) + extraFor(ctx, heroId, "protection");
    const planned = ctx.s.plannedAttacks[targetId];
    if (planned) {
      const by = Math.min(strength, planned.value);
      planned.value -= by;
      const secret = planned.secret ? { secret: true as const } : {};
      ctx.emit({
        type: "attackReduced",
        heroId: targetId,
        by,
        remaining: planned.value,
        ...secret,
      });
    }
  } else if (effect?.kind === "heal") {
    const amount = healAmount(ctx, effect, heroId);
    ctx.emit({ type: "instruction", heroId, kind: "heal", amount, target: "chosen" });
    changeHealth(ctx, targetId, amount);
  } else if (effect?.kind === "cureStatus") {
    cureStatus(ctx, targetId, effect.amount);
  } else if (effect?.kind === "grantAction") {
    grantAction(ctx, heroId, targetId, effect.actions);
  } else if (effect?.kind === "takeAttack") {
    takeAttack(ctx, heroId, targetId);
  } else if (effect?.kind === "roundBonus") {
    addRoundBonus(ctx, heroId, targetId, cardId, effect.element, effect.amount);
  }

  continueCard(ctx, heroId, cardId, rest);
}

/** Answer to a chooseShield prompt: lower that shield, then continue the card. */
export function chooseShield(ctx: Ctx, damageType: DamageType): void {
  const pending = ctx.s.pendingCard;
  if (ctx.s.prompt.kind !== "chooseShield" || !pending) reject("wrongTime");
  if (!standingShields(ctx.s.boss).includes(damageType)) reject("noShield");

  const [effect, ...rest] = pending.remaining.map((e) => ({ ...e }));
  const { heroId, cardId } = pending;
  ctx.s.pendingCard = null;
  if (effect?.kind === "lowerShield") {
    record(ctx, heroId, lowerShield(ctx, damageType, effect.amount));
  }
  continueCard(ctx, heroId, cardId, rest);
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
  // A card gave another hero an action: they take it now, then play comes back here.
  const granted = heroes.find((h) => h.id === ctx.s.grantedTurn);
  ctx.s.grantedTurn = null;
  if (granted && granted.id !== heroId) {
    ctx.s.actionReturn.push(heroId);
    startTurn(ctx, granted);
    return;
  }
  const extraTurn = current && current.immediateActions > 0 && current.actionsLeft > 0;
  if (current && (extraTurn || current.freePlays > 0)) {
    startTurn(ctx, current);
    return;
  }
  // The given action is done: carry on as if the interrupted hero had just finished theirs.
  const back = ctx.s.actionReturn.pop();
  if (back !== undefined) {
    finishAction(ctx, back);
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

/**
 * An amount printed on the card being played, less what a boss reaction weakened it by
 * (weakenCard), never below 0.
 */
function cardAmount(ctx: Ctx, value: ValueDef, heroId: string): number {
  const weakenedBy = ctx.s.currentCard?.weakenedBy ?? 0;
  return Math.max(0, resolveValue(ctx, value, heroId) - weakenedBy);
}

/** A heal's amount. Phoenix Owl's heal is the Attack's strength, which is already weakened. */
function healAmount(
  ctx: Ctx,
  effect: Extract<CardEffect, { kind: "heal" }>,
  heroId: string,
): number {
  return effect.fromAttack ? effect.amount : cardAmount(ctx, effect.amount, heroId);
}

/** Resolve card effects in order (p. 6). Pauses at an effect that needs the players to choose. */
function resolveEffects(
  ctx: Ctx,
  heroId: string,
  cardId: number,
  effects: readonly CardEffect[],
): void {
  // Effects can add effects to resolve next (a met condition, Phoenix Owl's heal).
  const queue = [...effects];
  while (queue.length > 0) {
    if (ctx.s.status !== "fighting") return;
    const effect = queue[0] as CardEffect;
    if (needsShieldChoice(ctx, effect)) {
      ctx.s.pendingCard = { heroId, cardId, remaining: castDraft(queue) };
      ctx.s.prompt = { kind: "chooseShield", heroId };
      ctx.emit({ type: "awaitingShieldChoice", heroId });
      return;
    }
    const reason = choiceFor(ctx, effect);
    if (reason) {
      ctx.s.pendingCard = { heroId, cardId, remaining: castDraft(queue) };
      ctx.s.prompt = { kind: "chooseHero", heroId, reason };
      ctx.emit({ type: "awaitingHeroChoice", heroId, reason });
      return;
    }
    queue.shift();
    queue.unshift(...applyEffect(ctx, heroId, effect));
  }
}

/** Why this effect must wait for the players to choose a hero, or null when it needn't. */
function choiceFor(ctx: Ctx, effect: CardEffect): HeroChoiceReason | null {
  switch (effect.kind) {
    case "protection":
      return "protection";
    case "heal":
      // With health in the app, a heal for a hero of choice needs to know who (our rule).
      return ctx.s.rules.trackHealth && effect.target === "chosen" ? "heal" : null;
    case "cureStatus":
      return effect.target === "chosen" ? "cure" : null;
    case "grantAction":
      // "This Hero" on the card: the hero already chosen for this card, if there is one.
      return ctx.s.currentCard?.chosenHeroId ? null : "grantAction";
    case "takeAttack":
      return "takeAttack";
    case "roundBonus":
      return effect.target === "chosen" ? "roundBonus" : null;
    default:
      return null;
  }
}

/** A shield of the players' choice, when more than one is standing (lowerShield). */
function needsShieldChoice(ctx: Ctx, effect: CardEffect): boolean {
  return (
    effect.kind === "lowerShield" &&
    effect.shield === undefined &&
    standingShields(ctx.s.boss).length > 1
  );
}

/** Apply one effect that needs no choice. Returns effects to resolve right after it. */
function applyEffect(ctx: Ctx, heroId: string, effect: CardEffect): readonly CardEffect[] {
  applySimpleEffect(ctx, heroId, effect);
  switch (effect.kind) {
    case "attack": {
      // Phoenix Owl: the card's first Attack also heals a hero of choice by its strength.
      const current = ctx.s.currentCard;
      if (!current?.heals || current.heroId !== heroId) return [];
      current.heals = false;
      const strength = current.lastAttack ?? 0;
      return strength > 0
        ? [{ kind: "heal", amount: strength, target: "chosen", fromAttack: true }]
        : [];
    }
    case "ifHealth": {
      if (!ctx.s.rules.trackHealth) {
        const text = `If you now have ${effect.atLeast} or more health points: ${effect.text}`;
        ctx.emit({ type: "note", heroId, text });
        return [];
      }
      const met = findHero(ctx, heroId).health >= effect.atLeast;
      ctx.emit({
        type: "conditionChecked",
        heroId,
        condition: "health",
        atLeast: effect.atLeast,
        met,
      });
      return met ? effect.then : [];
    }
    case "ifShieldBroken": {
      const met = ctx.s.currentCard?.brokeShield === true;
      ctx.emit({ type: "conditionChecked", heroId, condition: "shieldBroken", met });
      return met ? effect.then : [];
    }
    case "repeatCard": {
      const last = ctx.s.lastAttackCardId;
      const card = last === null ? undefined : ctx.cards[last];
      if (!card || (card.kind !== "action" && card.kind !== "item")) {
        ctx.emit({ type: "nothingToRepeat", heroId });
        return [];
      }
      ctx.emit({ type: "cardRepeated", heroId, cardId: card.id });
      // Lightning is ignored (owner, 2026-12-13); a replay never starts another replay.
      return card.effects.filter((e) => e.kind !== "haste" && e.kind !== "repeatCard");
    }
    case "ifDamage": {
      const met = (ctx.s.currentCard?.damage ?? 0) >= effect.atLeast;
      ctx.emit({
        type: "conditionChecked",
        heroId,
        condition: "damage",
        atLeast: effect.atLeast,
        met,
      });
      return met ? effect.then : [];
    }
    default:
      return [];
  }
}

function applySimpleEffect(ctx: Ctx, heroId: string, effect: CardEffect): void {
  switch (effect.kind) {
    case "attack": {
      const amount = Math.max(
        0,
        cardAmount(ctx, effect.amount, heroId) +
          bonusFor(ctx, effect.damageType) +
          combo(ctx, heroId, effect.damageType) +
          boost(ctx, heroId) +
          extraFor(ctx, heroId, "attack", effect.damageType),
      );
      if (!ctx.s.attackTypesPlayed.includes(effect.damageType)) {
        ctx.s.attackTypesPlayed.push(effect.damageType);
      }
      const current = ctx.s.currentCard;
      if (current?.heroId === heroId) current.lastAttack = amount;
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
        cardAmount(ctx, effect.amount, heroId) +
          bonusFor(ctx, effect.damageType) +
          extraFor(ctx, heroId, "support", effect.damageType),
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
    case "draw": {
      const amount = effect.kind === "heal" ? healAmount(ctx, effect, heroId) : effect.amount;
      ctx.emit({ type: "instruction", heroId, kind: effect.kind, amount, target: effect.target });
      if (effect.kind === "heal") {
        // A heal for a hero of choice is handled in chooseHero when health is in the app.
        const healed =
          effect.target === "all"
            ? ctx.s.heroes.map((h) => h.id)
            : effect.target === "self"
              ? [heroId]
              : [];
        for (const id of healed) changeHealth(ctx, id, amount);
      }
      return;
    }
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
    case "grantAction": {
      // Only reached when a hero was already chosen for this card ("this Hero").
      const target = ctx.s.currentCard?.chosenHeroId ?? heroId;
      grantAction(ctx, heroId, target, effect.actions);
      return;
    }
    case "healByNextAttack":
      findHero(ctx, heroId).attackHeal = true;
      ctx.emit({ type: "attackHealAdded", heroId });
      return;
    case "protection":
    case "takeAttack":
      // These always wait for a hero choice (choiceFor) and are applied in chooseHero.
      throw new Error(`Card effect "${effect.kind}" needs a chosen hero`);
    case "ifHealth":
    case "ifDamage":
    case "ifShieldBroken":
      return;
    case "repeatCard":
      // The replay is queued in applyEffect.
      return;
    case "repeatNext":
      findHero(ctx, heroId).repeatNext = effect.damageType;
      ctx.emit({ type: "repeatNextAdded", heroId, damageType: effect.damageType });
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
    case "lowerShield": {
      // A shield of choice is asked for when two or more stand (needsShieldChoice).
      const type = effect.shield ?? standingShields(ctx.s.boss)[0];
      if (!type || !standingShields(ctx.s.boss).includes(type)) {
        ctx.emit({ type: "noShieldToLower", heroId });
        return;
      }
      record(ctx, heroId, lowerShield(ctx, type, effect.amount));
      return;
    }
    case "boostNext": {
      const { element, amount, damageType, every } = effect;
      const boost: CardBoost = {
        element,
        amount,
        ...(damageType ? { damageType } : {}),
        ...(every ? { every } : {}),
      };
      findHero(ctx, heroId).nextBoosts.push(boost);
      ctx.emit({ type: "nextBoostAdded", heroId, ...boost });
      return;
    }
    case "roundBonus":
      // A hero of choice is asked for (choiceFor) and handled in chooseHero.
      addRoundBonus(
        ctx,
        heroId,
        heroId,
        ctx.s.currentCard?.cardId ?? 0,
        effect.element,
        effect.amount,
      );
      return;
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

/** Extra actions for another hero, to take right after this card (Horn of the Chieftain). */
function grantAction(ctx: Ctx, heroId: string, targetId: string, actions: number): void {
  const target = findHero(ctx, targetId);
  target.actionsLeft += actions;
  target.immediateActions += actions;
  if (targetId === heroId) {
    ctx.emit({ type: "extraActions", heroId, actions });
    return;
  }
  ctx.s.grantedTurn = targetId;
  ctx.emit({ type: "actionGranted", heroId: targetId, by: heroId, actions });
}

/**
 * Chivalrous Assistance: the hero's own boss attack is cancelled and they take the one planned
 * against the chosen hero, who then has none (card front).
 */
function takeAttack(ctx: Ctx, heroId: string, fromHeroId: string): void {
  if (fromHeroId === heroId) reject("notYourself");
  const planned = ctx.s.plannedAttacks;
  const theirs = planned[fromHeroId];
  delete planned[fromHeroId];
  if (theirs) planned[heroId] = theirs;
  else delete planned[heroId];
  ctx.emit({
    type: "attackTaken",
    heroId,
    fromHeroId,
    attack: theirs
      ? { name: theirs.name, value: theirs.value, ...(theirs.secret ? { secret: true } : {}) }
      : null,
  });
}

/**
 * Phoenix Owl's waiting heal moves onto the hand card the hero plays now. Without an Attack on
 * that card it is lost. Items are not hand cards and leave it waiting.
 */
function takeAttackHeal(ctx: Ctx, hero: Draft<HeroState>, card: CardDefinition): boolean {
  if (card.kind !== "action" || !hero.attackHeal) return false;
  hero.attackHeal = false;
  if (card.effects.some((effect) => effect.kind === "attack")) return true;
  ctx.emit({ type: "attackHealLost", heroId: hero.id });
  return false;
}

/**
 * The bonuses waiting for this hero's next hand card (boostNext) move onto the card they play
 * now. A bonus with nothing to work on on that card is lost. Items leave them waiting.
 */
function takeNextBoosts(
  ctx: Ctx,
  hero: Draft<HeroState>,
  card: CardDefinition,
): readonly CardBoost[] {
  if (card.kind !== "action" || hero.nextBoosts.length === 0) return [];
  const waiting: readonly CardBoost[] = hero.nextBoosts.map((boost) => ({ ...boost }));
  hero.nextBoosts = [];
  const kept: CardBoost[] = [];
  for (const boost of waiting) {
    const works = card.effects.some((effect) =>
      boostWorksOn(boost, effect.kind, "damageType" in effect ? effect.damageType : undefined),
    );
    if (works) kept.push(boost);
    else ctx.emit({ type: "nextBoostLost", heroId: hero.id, ...boost });
  }
  return kept;
}

/** Does a boost work on an effect of this kind and damage type? */
function boostWorksOn(boost: CardBoost, kind: string, damageType?: DamageType): boolean {
  return kind === boost.element && (!boost.damageType || damageType === boost.damageType);
}

/**
 * repeatNext is waiting: the hand card the hero plays now resolves twice if it has an Attack of
 * that type. Otherwise it is lost. Items leave it waiting.
 */
function takeRepeatNext(ctx: Ctx, hero: Draft<HeroState>, card: CardDefinition): boolean {
  const type = hero.repeatNext;
  if (card.kind !== "action" || type === null) return false;
  hero.repeatNext = null;
  if (card.effects.some((e) => e.kind === "attack" && e.damageType === type)) return true;
  ctx.emit({ type: "repeatNextLost", heroId: hero.id, damageType: type });
  return false;
}

/** roundBonus: the same card played again moves its bonus to the new hero. */
function addRoundBonus(
  ctx: Ctx,
  heroId: string,
  targetId: string,
  cardId: number,
  element: BoostedElement,
  amount: number,
): void {
  for (const hero of ctx.s.heroes) {
    hero.roundBonuses = hero.roundBonuses.filter((bonus) => bonus.cardId !== cardId);
  }
  findHero(ctx, targetId).roundBonuses.push({ cardId, element, amount });
  ctx.emit({ type: "roundBonusAdded", heroId: targetId, by: heroId, cardId, element, amount });
}

/**
 * Extra strength from cards for one Attack, Support or Protection of this hero: the bonuses
 * their current card took from boostNext, and their round bonuses.
 */
function extraFor(
  ctx: Ctx,
  heroId: string,
  element: BoostedElement,
  damageType?: DamageType,
): number {
  let extra = 0;
  const current = ctx.s.currentCard;
  if (current?.heroId === heroId && current.boosts && current.boosts.length > 0) {
    const kept: CardBoost[] = [];
    for (const boost of current.boosts) {
      if (!boostWorksOn(boost, element, damageType)) {
        kept.push(boost);
        continue;
      }
      extra += boost.amount;
      ctx.emit({ type: "nextBoostUsed", heroId, ...boost });
      if (boost.every) kept.push(boost);
    }
    current.boosts = castDraft(kept);
  }
  for (const bonus of findHero(ctx, heroId).roundBonuses) {
    if (bonus.element !== element) continue;
    extra += bonus.amount;
    ctx.emit({ type: "roundBonusUsed", heroId, ...bonus });
  }
  return extra;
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
function hitBoss(ctx: Ctx, heroId: string, damageType: DamageType, full: number): void {
  const hero = findHero(ctx, heroId);
  // Underground (our rule): arrows fly half blind. The last step, after every bonus.
  let amount = full;
  if (ctx.s.boss.cavedIn && damageType === "ranged" && full > 1) {
    amount = Math.ceil(full / 2);
    ctx.emit({ type: "rangedHalved", heroId, from: full, to: amount });
  }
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
  if (hit.broken) current.brokeShield = true;
  current.damage += hit.dealt;
  const best = hero.stats.bestHit;
  if (!best || current.damage > best.damage) {
    hero.stats.bestHit = { cardId: current.cardId, damage: current.damage };
  }
}
