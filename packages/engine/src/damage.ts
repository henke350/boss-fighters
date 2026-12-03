/** Damage to the boss: shields first, then life (rulebook p. 6, 8). */
import { checkAbilities } from "./abilities";
import { endFight, type Ctx } from "./context";
import type { DamageType } from "./definitions";

/**
 * Deal damage of one type. It first goes into the boss shield of the same type; only once that
 * shield is broken does damage of that type reach the boss (p. 8). Damage beyond what breaks the
 * shield carries on to the boss unless the boss's shields discard overkill.
 */
export function damageBoss(ctx: Ctx, damageType: DamageType, amount: number): void {
  if (amount <= 0 || ctx.s.status !== "fighting") {
    return;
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

  if (rest > 0) {
    reduceBossLife(ctx, rest, damageType);
  }
  // Abilities run after the damage is fully dealt, so they never see a half-resolved hit.
  if (broken) checkAbilities(ctx, { on: "shieldBroken", damageType });
}

/** Take life off the boss directly (shields don't apply, e.g. Poison). Wins at 0 (p. 6). */
export function reduceBossLife(ctx: Ctx, amount: number, source: DamageType | "poison"): void {
  const boss = ctx.s.boss;
  boss.life = Math.max(0, boss.life - amount);
  ctx.emit({ type: "bossDamaged", amount, source, life: boss.life });
  if (boss.life === 0) {
    endFight(ctx, "won");
    return;
  }
  checkAbilities(ctx, { on: "lifeChanged" });
}
