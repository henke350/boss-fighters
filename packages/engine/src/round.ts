/**
 * The round cycle (rulebook p. 6–8). The app runs phases 1, 2 and 4 by itself; the players
 * confirm the end of phases 4–7 with the check mark.
 */
import { castDraft } from "immer";
import { enterPhase, reject, type Ctx } from "./context";
import { reduceBossLife } from "./damage";
import type { BossDefinition } from "./definitions";
import { shuffle } from "./rng";
import { ACTIONS_PER_ROUND } from "./state";

/** Phases 1–3 of a round: plan attacks, raise shields, open the Action phase. */
export function beginRound(ctx: Ctx, round: number): void {
  ctx.s.round = round;
  ctx.emit({ type: "roundStarted", round });

  enterPhase(ctx, "planning");
  planAttacks(ctx);

  const shields = ctx.boss.shields;
  if (shields && round >= shields.fromRound) {
    enterPhase(ctx, "shield");
    ctx.s.boss.shields = { ...shields.values };
    ctx.emit({ type: "shieldsRaised", shields: { ...shields.values } });
  } else {
    ctx.s.boss.shields = null;
  }

  enterPhase(ctx, "action");
  for (const hero of ctx.s.heroes) {
    hero.actionsLeft = ACTIONS_PER_ROUND;
    hero.immediateActions = 0;
  }
  ctx.s.attackTypesPlayed = [];
  ctx.s.pendingCard = null;
  ctx.s.prompt = { kind: "chooseStartingHero" };
}

/** Phase 1: each hero gets one attack from the boss's shuffled attack deck (p. 6). */
function planAttacks(ctx: Ctx): void {
  const boss = ctx.s.boss;
  const drawn: number[] = [];
  ctx.s.plannedAttacks = {};

  for (const hero of ctx.s.heroes) {
    if (boss.attackDeck.length === 0) {
      // Reshuffle the discard. A deck smaller than the group also reuses this round's attacks.
      const pool = boss.attackDiscard.length > 0 ? [...boss.attackDiscard] : [...drawn];
      const [reshuffled, rng] = shuffle(ctx.s.rng, pool);
      ctx.s.rng = rng;
      boss.attackDeck = reshuffled;
      boss.attackDiscard = [];
    }
    const index = boss.attackDeck.pop();
    const attack = index === undefined ? undefined : ctx.boss.attacks[index];
    if (index === undefined || !attack) {
      throw new Error(`Boss "${ctx.boss.id}" has no attacks to draw`);
    }
    drawn.push(index);
    const effects = attack.effects ?? [];
    ctx.s.plannedAttacks[hero.id] = {
      name: attack.name,
      value: attack.value,
      effects: castDraft(effects),
    };
    ctx.emit({
      type: "attackPlanned",
      heroId: hero.id,
      name: attack.name,
      value: attack.value,
      effects,
    });
  }
  // Attacks drawn this round go to the discard only now, so they can't be redrawn this round
  // (unless the deck is smaller than the group). Invariant: deck + discard = full attack deck.
  const left = [...boss.attackDeck];
  boss.attackDiscard = fullAttackDeck(ctx.boss).filter((index) => {
    const at = left.indexOf(index);
    if (at === -1) return true;
    left.splice(at, 1);
    return false;
  });
}

/** Every attack card of a boss, as indices into its attack list (with copies). */
export function fullAttackDeck(boss: BossDefinition): number[] {
  return boss.attacks.flatMap((attack, index) =>
    Array.from({ length: attack.copies ?? 1 }, () => index),
  );
}

/** Phase 4: every hero takes their remaining boss attack (p. 7–8). */
export function startAttackPhase(ctx: Ctx): void {
  enterPhase(ctx, "attack");
  for (const hero of ctx.s.heroes) {
    const planned = ctx.s.plannedAttacks[hero.id];
    if (planned && planned.value > 0) {
      // Additional effects only apply if the attack was not reduced to 0 (p. 8).
      const effects = planned.effects.map((e) => ({ ...e }));
      ctx.emit({ type: "heroHit", heroId: hero.id, damage: planned.value, effects });
    } else {
      ctx.emit({ type: "heroUnharmed", heroId: hero.id });
    }
  }
  ctx.s.prompt = { kind: "confirm", phase: "attack" };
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
