/**
 * Internal plumbing shared by the command handlers.
 *
 * Handlers work on an Immer draft (`ctx.s`): they may write to it as if it were mutable, and
 * Immer turns that into a new immutable state. Definitions are read from `ctx.boss` /
 * `ctx.cards` (the original frozen objects, never drafts), so data copied into events is plain.
 */
import type { Draft } from "immer";
import type { BossDefinition, CardCatalog, ValueDef } from "./definitions";
import type { GameEvent, RejectReason } from "./messages";
import { nextInt } from "./rng";
import type { GameState, HeroState } from "./state";

export interface Ctx {
  readonly s: Draft<GameState>;
  readonly boss: BossDefinition;
  readonly cards: CardCatalog;
  emit(event: GameEvent): void;
}

/** Thrown inside a handler to refuse a command. The state is then left unchanged. */
export class Rejection extends Error {
  constructor(readonly reason: RejectReason) {
    super(reason);
  }
}

export function reject(reason: RejectReason): never {
  throw new Rejection(reason);
}

export function findHero(ctx: Ctx, heroId: string): Draft<HeroState> {
  return ctx.s.heroes.find((h) => h.id === heroId) ?? reject("unknownHero");
}

/** Turn a ValueDef into a number, drawing from the seeded RNG for random ranges. */
export function resolveValue(ctx: Ctx, value: ValueDef): number {
  if (typeof value === "number") {
    return value;
  }
  const [min, max] = value.random;
  const [result, next] = nextInt(ctx.s.rng, min, max);
  ctx.s.rng = next;
  return result;
}

/** Enter a phase and announce it. */
export function enterPhase(ctx: Ctx, phase: GameState["phase"]): void {
  ctx.s.phase = phase;
  ctx.emit({ type: "phaseStarted", round: ctx.s.round, phase });
}

export function endFight(ctx: Ctx, result: "won" | "lost"): void {
  ctx.s.status = result;
  ctx.s.prompt = { kind: "none" };
  ctx.s.pendingCard = null;
  ctx.emit({ type: result, round: ctx.s.round });
}
