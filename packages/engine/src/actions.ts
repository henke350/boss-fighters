/** Phase 3, the Action phase: turns, playing cards and resolving their effects (p. 6–7). */
import { castDraft, type Draft } from "immer";
import { findHero, reject, resolveValue, type Ctx } from "./context";
import { damageBoss } from "./damage";
import type { CardEffect } from "./definitions";
import { startAttackPhase } from "./round";
import type { HeroState } from "./state";

export function chooseStartingHero(ctx: Ctx, heroId: string): void {
  if (ctx.s.status !== "fighting" || ctx.s.prompt.kind !== "chooseStartingHero") {
    reject("wrongTime");
  }
  startTurn(ctx, findHero(ctx, heroId));
}

export function playCard(ctx: Ctx, cardId: number): void {
  const hero = currentHero(ctx);
  const card = ctx.cards[cardId] ?? reject("unknownCard");
  if (card.kind !== "action") reject("notAnActionCard");

  spendAction(hero);
  ctx.emit({ type: "cardPlayed", heroId: hero.id, cardId });
  resolveEffects(ctx, hero.id, cardId, card.effects);
  if (ctx.s.status === "fighting" && !ctx.s.pendingCard) {
    finishAction(ctx, hero.id);
  }
}

export function pass(ctx: Ctx): void {
  const hero = currentHero(ctx);
  spendAction(hero);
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
  if (current && current.immediateActions > 0 && current.actionsLeft > 0) {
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

    if (effect.kind === "protection") {
      ctx.s.pendingCard = { heroId, cardId, remaining: castDraft(effects.slice(i)) };
      ctx.s.prompt = { kind: "chooseHero", heroId, reason: "protection" };
      ctx.emit({ type: "awaitingHeroChoice", heroId, reason: "protection" });
      return;
    }
    applyEffect(ctx, heroId, effect);
  }
}

function applyEffect(
  ctx: Ctx,
  heroId: string,
  effect: Exclude<CardEffect, { kind: "protection" }>,
) {
  switch (effect.kind) {
    case "attack": {
      const amount = resolveValue(ctx, effect.amount);
      if (!ctx.s.attackTypesPlayed.includes(effect.damageType)) {
        ctx.s.attackTypesPlayed.push(effect.damageType);
      }
      damageBoss(ctx, effect.damageType, amount);
      return;
    }
    case "support": {
      // Supports only work after an Attack of the same type this round, by anyone (p. 6).
      if (!ctx.s.attackTypesPlayed.includes(effect.damageType)) {
        ctx.emit({ type: "supportFailed", heroId, damageType: effect.damageType });
        return;
      }
      damageBoss(ctx, effect.damageType, resolveValue(ctx, effect.amount));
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
      return;
    case "loseHealth":
      ctx.emit({
        type: "instruction",
        heroId,
        kind: "loseHealth",
        amount: effect.amount,
        target: "self",
      });
      return;
    case "poisonBoss":
      ctx.s.boss.poison += effect.amount;
      ctx.emit({ type: "bossPoisoned", added: effect.amount, total: ctx.s.boss.poison });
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
