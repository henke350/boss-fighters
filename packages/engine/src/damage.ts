/** Damage to the boss: shields first, then life (rulebook p. 6, 8). */
import { emptyCubeOnDefeat, engulfDamage } from "./cube";
import { checkAbilities } from "./abilities";
import { endFight, type Ctx } from "./context";
import {
  awaitingLastRoll,
  beginLastStand,
  biggerHalf,
  damageCore,
  damageHalf,
  meltingDown,
  splitInTwo,
} from "./laststand";
import { DAMAGE_TYPES, type BossPosition, type DamageType } from "./definitions";
import type { BossState } from "./state";

/** Damage types that can't reach the boss in each position (our rule). */
export const OUT_OF_REACH: Readonly<Record<BossPosition, readonly DamageType[]>> = {
  ground: [],
  air: ["melee"],
  water: ["melee", "ranged"],
  underground: ["ranged"],
};

/** What a hit did: damage dealt (shields, life or guards) and whether it broke a shield. */
export interface HitResult {
  readonly dealt: number;
  readonly broken: boolean;
}

/**
 * Deal damage of one type. It first goes into the boss shield of the same type; only once that
 * shield is broken does damage of that type reach the boss (p. 8). Damage beyond what breaks the
 * shield carries on to the boss unless the boss's shields discard overkill.
 */
export function damageBoss(ctx: Ctx, damageType: DamageType, amount: number): HitResult {
  if (amount <= 0 || ctx.s.status !== "fighting") {
    return { dealt: 0, broken: false };
  }
  // A last stand: the exposed core takes every type; a boss waiting for its die takes nothing.
  if (meltingDown(ctx.s.boss)) {
    return { dealt: damageCore(ctx, amount, damageType), broken: false };
  }
  if (awaitingLastRoll(ctx.s.boss)) return { dealt: 0, broken: false };
  if (splitInTwo(ctx.s.boss)) {
    return { dealt: damageHalf(ctx, amount, damageType), broken: false };
  }
  // The boss's young stand in front of it (our rule): they take everything, of every type.
  if (broodStanding(ctx.s.boss)) {
    const dealt = damageGuards(ctx, damageType, amount);
    chargeDamage(ctx, dealt);
    if (!broodStanding(ctx.s.boss)) {
      ctx.s.boss.guards = [];
      ctx.s.boss.brood = null;
      ctx.emit({ type: "broodDefeated" });
    }
    return { dealt, broken: false };
  }
  if (OUT_OF_REACH[ctx.s.boss.position].includes(damageType)) {
    return { dealt: damageGuards(ctx, damageType, amount), broken: false };
  }
  let rest = amount;
  let broken = false;
  const shields = ctx.s.boss.shields;
  const shield = shields?.[damageType] ?? 0;

  if (shields && shield > 0) {
    const absorbed = Math.min(shield, rest);
    shields[damageType] = shield - absorbed;
    rest -= absorbed;
    ctx.emit({
      type: "shieldDamaged",
      damageType,
      amount: absorbed,
      remaining: shields[damageType],
    });
    if (shields[damageType] === 0) {
      ctx.emit({ type: "shieldBroken", damageType });
      broken = true;
      if (rest > 0 && ctx.boss.shields?.discardOverkill) {
        ctx.emit({ type: "overkillDiscarded", damageType, amount: rest });
        rest = 0;
      }
    }
  }

  const dealt = amount - rest + Math.min(rest, ctx.s.boss.life);
  if (rest > 0) {
    reduceBossLife(ctx, rest, damageType);
  }
  if (ctx.s.status === "fighting") {
    chargeDamage(ctx, dealt);
    engulfDamage(ctx, dealt);
  }
  // Abilities run after the damage is fully dealt, so they never see a half-resolved hit.
  if (broken) checkAbilities(ctx, { on: "shieldBroken", damageType });
  return { dealt, broken };
}

/** Boss shields still standing (above 0), in the order of DAMAGE_TYPES. */
export function standingShields(boss: Pick<BossState, "shields">): DamageType[] {
  const shields = boss.shields;
  if (!shields) return [];
  return DAMAGE_TYPES.filter((type) => shields[type] > 0);
}

/**
 * Lower one boss shield (lowerShield; the original app's `DestroyOneKindOfShield` element).
 * Not damage to the boss: what is left over is lost, whatever the boss's position.
 */
export function lowerShield(ctx: Ctx, damageType: DamageType, amount: number): HitResult {
  const shields = ctx.s.boss.shields;
  const shield = shields?.[damageType] ?? 0;
  if (!shields || shield <= 0 || amount <= 0 || ctx.s.status !== "fighting") {
    return { dealt: 0, broken: false };
  }
  const lowered = Math.min(shield, amount);
  shields[damageType] = shield - lowered;
  ctx.emit({ type: "shieldDamaged", damageType, amount: lowered, remaining: shields[damageType] });
  const broken = shields[damageType] === 0;
  if (broken) {
    ctx.emit({ type: "shieldBroken", damageType });
    checkAbilities(ctx, { on: "shieldBroken", damageType });
  }
  return { dealt: lowered, broken };
}

/** Are the boss's young standing in front of it? */
export function broodStanding(boss: Pick<BossState, "brood" | "guards">): boolean {
  return boss.brood !== null && boss.guards.some((guard) => guard.life > 0);
}

/** Damage to the boss wears down a charge it is building (our rule). */
function chargeDamage(ctx: Ctx, dealt: number): void {
  const charge = ctx.s.boss.charge;
  if (!charge || dealt <= 0) return;
  charge.dealt = Math.min(charge.needed, charge.dealt + dealt);
  ctx.emit({ type: "chargeProgress", dealt: charge.dealt, needed: charge.needed });
  if (charge.dealt >= charge.needed) {
    ctx.emit({ type: "chargeBroken", name: charge.name });
    ctx.s.boss.charge = null;
  }
}

/**
 * Damage that can't reach the boss goes into its guards in order, the rest into the next one.
 * Whatever is left after the last guard is lost.
 */
function damageGuards(ctx: Ctx, damageType: DamageType, amount: number): number {
  let rest = amount;
  ctx.s.boss.guards.forEach((guard, index) => {
    if (rest <= 0 || guard.life <= 0) return;
    const taken = Math.min(guard.life, rest);
    guard.life -= taken;
    rest -= taken;
    ctx.emit({ type: "guardDamaged", index, amount: taken, life: guard.life, damageType });
    if (guard.life === 0) ctx.emit({ type: "guardCut", index });
  });
  return amount - rest;
}

/** Take life off the boss directly (shields don't apply, e.g. Poison). Wins at 0 (p. 6). */
export function reduceBossLife(
  ctx: Ctx,
  amount: number,
  source: DamageType | "poison" | "direct",
): void {
  const boss = ctx.s.boss;
  if (meltingDown(boss)) {
    if (source !== "poison") damageCore(ctx, amount, source);
    return;
  }
  if (awaitingLastRoll(boss)) return;
  if (splitInTwo(boss)) {
    if (source !== "poison") damageHalf(ctx, amount, source, biggerHalf(boss));
    return;
  }
  boss.life = Math.max(0, boss.life - amount);
  ctx.emit({ type: "bossDamaged", amount, source, life: boss.life });
  if (boss.life === 0) {
    if (beginLastStand(ctx)) return;
    emptyCubeOnDefeat(ctx);
    endFight(ctx, "won");
    return;
  }
  // Attacks count toward a charge in damageBoss (shields included); the rest counts here.
  if (source === "poison" || source === "direct") {
    chargeDamage(ctx, amount);
    engulfDamage(ctx, amount);
  }
  checkAbilities(ctx, { on: "lifeChanged" });
}
