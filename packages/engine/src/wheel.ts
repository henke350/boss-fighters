/**
 * The wheel of fortune (our rule, not in the original game): a gambling boss spins it at the start
 * of a round, and the result changes that round. The heroes see the result before anyone acts and
 * may spend one Action to spin again, once; the result pays out when the first card of the round
 * is played or passed (or at the latest when the boss attacks), so nothing ever has to be undone.
 */
import { changeHealth, type Ctx } from "./context";
import { DAMAGE_TYPES, WHEEL_RESULTS, type WheelResult } from "./definitions";
import { nextInt } from "./rng";

/** House Wins: the boss heals this much (never above its starting life). */
export const WHEEL_BOSS_HEAL = 4;
/** Loaded Dice: every shield is this much higher. */
export const WHEEL_SHIELD_BONUS = 2;
/** Your Lucky Day: every hero heals this much. */
export const WHEEL_HERO_HEAL = 2;

function roll(ctx: Ctx): WheelResult {
  const [index, rng] = nextInt(ctx.s.rng, 0, WHEEL_RESULTS.length - 1);
  ctx.s.rng = rng;
  return WHEEL_RESULTS[index] ?? "bust";
}

/** The boss spins at the start of a round. Enraged, it spins twice and keeps the worse result. */
export function spinWheel(ctx: Ctx): void {
  const first = roll(ctx);
  if (!ctx.s.boss.enraged) {
    ctx.s.boss.wheel = { result: first, respun: false, settled: false };
    ctx.emit({ type: "wheelSpun", result: first, respin: false });
    return;
  }
  const second = roll(ctx);
  const firstIsWorse = WHEEL_RESULTS.indexOf(first) <= WHEEL_RESULTS.indexOf(second);
  const [result, discarded] = firstIsWorse ? [first, second] : [second, first];
  ctx.s.boss.wheel = { result, respun: false, settled: false };
  ctx.emit({ type: "wheelSpun", result, respin: false, discarded });
}

/** May the heroes still spin again this round? */
export function canRespin(wheel: { respun: boolean; settled: boolean } | null): boolean {
  return wheel !== null && !wheel.respun && !wheel.settled;
}

/** A hero spins again: one spin, and that result stands, better or worse. */
export function respin(ctx: Ctx, heroId: string): void {
  const result = roll(ctx);
  ctx.s.boss.wheel = { result, respun: true, settled: false };
  ctx.emit({ type: "wheelSpun", result, respin: true, heroId });
}

/** Pay out the wheel's result, once. Called before the first card of the round resolves. */
export function settleWheel(ctx: Ctx): void {
  const boss = ctx.s.boss;
  const wheel = boss.wheel;
  if (!wheel || wheel.settled) return;
  wheel.settled = true;
  ctx.emit({ type: "wheelSettled", result: wheel.result });

  switch (wheel.result) {
    case "jackpot":
      for (const hero of ctx.s.heroes) {
        const planned = ctx.s.plannedAttacks[hero.id];
        if (!planned || planned.value <= 0) continue;
        const by = planned.value;
        planned.value += by;
        ctx.emit({ type: "attackStrengthened", heroId: hero.id, by, value: planned.value });
      }
      return;
    case "houseWins": {
      const amount = Math.max(0, Math.min(WHEEL_BOSS_HEAL, boss.startingLife - boss.life));
      if (amount === 0) return;
      boss.life += amount;
      ctx.emit({ type: "bossHealed", amount, life: boss.life });
      return;
    }
    case "loadedDice": {
      const shields = (boss.shields ??= { melee: 0, ranged: 0, magic: 0 });
      for (const damageType of DAMAGE_TYPES) {
        shields[damageType] += WHEEL_SHIELD_BONUS;
        ctx.emit({
          type: "shieldRaised",
          damageType,
          amount: WHEEL_SHIELD_BONUS,
          value: shields[damageType],
        });
      }
      return;
    }
    case "stickyFingers": {
      // The app can't see the hands: it names the hero, the table takes the card (see describe).
      const [index, rng] = nextInt(ctx.s.rng, 0, ctx.s.heroes.length - 1);
      ctx.s.rng = rng;
      const hero = ctx.s.heroes[index];
      if (hero) ctx.emit({ type: "cardStolen", heroId: hero.id });
      return;
    }
    case "shuffle": {
      const heroes = ctx.s.heroes;
      if (heroes.length < 2) return;
      const [a, afterA] = nextInt(ctx.s.rng, 0, heroes.length - 1);
      const [step, afterB] = nextInt(afterA, 1, heroes.length - 1);
      ctx.s.rng = afterB;
      const first = heroes[a];
      const second = heroes[(a + step) % heroes.length];
      if (!first || !second) return;
      const firstAttack = ctx.s.plannedAttacks[first.id];
      const secondAttack = ctx.s.plannedAttacks[second.id];
      if (!firstAttack || !secondAttack) return;
      ctx.s.plannedAttacks[first.id] = secondAttack;
      ctx.s.plannedAttacks[second.id] = firstAttack;
      ctx.emit({ type: "attacksSwapped", heroIds: [first.id, second.id] });
      return;
    }
    case "luckyDay":
      for (const hero of ctx.s.heroes) changeHealth(ctx, hero.id, WHEEL_HERO_HEAL);
      return;
    case "bust":
      if (boss.shields === null) return;
      boss.shields = null;
      ctx.emit({ type: "shieldsDropped" });
      return;
  }
}
