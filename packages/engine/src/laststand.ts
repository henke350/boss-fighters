/**
 * A boss's last stand (our rule, not in the original game): the first time such a boss reaches 0
 * life it does not fall. What happens instead is written in the boss file:
 *
 * - "meltdown": its core is exposed with a life of its own and counts down. Destroy the core in
 *   time and the boss falls quietly; otherwise it explodes over every hero, then falls.
 * - "lastRoll": one hero rolls a die. On most faces the boss is defeated; on the others it comes
 *   back with a little life, enraged. The second time it reaches 0 life it simply falls.
 *
 * - "split": it bursts into two halves with a life of their own. The players choose which one
 *   their cards hit; both must be destroyed. A sticky boss's swallowed cards are shared out
 *   between the halves, and each half can be shaken loose on its own.
 *
 * The damage left on the card that brought the boss to 0 is lost. The app never ends a fight as
 * lost by itself, so after the explosion the fight is won; the players give up if everyone fell.
 */
import { enrage, lifeFactor, scaleByDifficulty } from "./abilities";
import { damageHero, endFight, reject, type Ctx } from "./context";
import { releaseFromHalf, splitCube } from "./cube";
import type { DamageType } from "./definitions";
import { nextInt } from "./rng";
import { startAttackPhase } from "./round";
import type { BossState } from "./state";

/** The last roll uses an ordinary six-sided die. */
export const LAST_ROLL_FACES = 6;

/** Is the fight waiting for a hero to roll the boss's last die? */
export function awaitingLastRoll(boss: Pick<BossState, "lastStand">): boolean {
  return boss.lastStand?.kind === "lastRoll" && boss.lastStand.face === null;
}

/** Has the boss burst into two halves that still have to be destroyed? */
export function splitInTwo(boss: Pick<BossState, "lastStand">): boolean {
  return boss.lastStand?.kind === "split";
}

/** The half with the most life left (the first one on a tie). */
export function biggerHalf(boss: Pick<BossState, "lastStand">): number {
  const stand = boss.lastStand;
  if (stand?.kind !== "split") return 0;
  return (stand.halves[1]?.life ?? 0) > (stand.halves[0]?.life ?? 0) ? 1 : 0;
}

/** Is the boss's core counting down? */
export function meltingDown(boss: Pick<BossState, "lastStand">): boolean {
  return boss.lastStand?.kind === "meltdown";
}

/**
 * Life "per hero", scaled the way boss life is: difficulty and boss strength, then Glass Boss
 * halves it.
 */
function lifeFor(ctx: Ctx, perHero: number): number {
  const factor = lifeFactor(ctx.boss, ctx.s.difficulty) * ctx.s.bossStrength;
  const full = Math.max(1, Math.round(perHero * ctx.s.heroes.length * factor));
  return ctx.s.rules.challenge === "glassBoss" ? Math.ceil(full / 2) : full;
}

/** The hero whose turn it is; outside a turn, the first hero. */
function roller(ctx: Ctx): string {
  const prompt = ctx.s.prompt;
  if (prompt.kind === "action" || prompt.kind === "chooseHero" || prompt.kind === "chooseShield") {
    return prompt.heroId;
  }
  return ctx.s.currentCard?.heroId ?? ctx.s.heroes[0]?.id ?? "";
}

/**
 * The boss just reached 0 life. Returns true if it makes a last stand instead of falling: only
 * bosses that have one, and only the first time.
 */
export function beginLastStand(ctx: Ctx): boolean {
  const definition = ctx.boss.lastStand;
  const boss = ctx.s.boss;
  if (!definition || boss.lastStand) return false;
  boss.poison = 0;
  boss.charge = null;
  boss.weakSpot = null;

  if (definition.kind === "meltdown") {
    const life = lifeFor(ctx, definition.coreLifePerHero);
    const damage = scaleByDifficulty(ctx, definition.damage);
    const rounds = definition.rounds;
    boss.lastStand = {
      kind: "meltdown",
      life,
      startingLife: life,
      roundsLeft: rounds,
      damage,
      sealed: true,
    };
    // No shields and no attacks while the core counts down.
    boss.shields = null;
    ctx.s.plannedAttacks = {};
    ctx.emit({ type: "meltdownStarted", life, rounds, damage });
    return true;
  }

  if (definition.kind === "split") {
    const life = lifeFor(ctx, definition.lifePerHero);
    const half = { life, startingLife: life, damageThisRound: 0, shaken: false };
    boss.lastStand = {
      kind: "split",
      halves: [half, { ...half }],
      aim: 0,
      lastHit: null,
      sealed: true,
    };
    boss.shields = null;
    ctx.emit({ type: "bossSplit", life });
    splitCube(ctx);
    return true;
  }

  const heroId = roller(ctx);
  boss.lastStand = { kind: "lastRoll", heroId, face: null, attackWaiting: false };
  ctx.emit({ type: "lastRollOffered", heroId });
  return true;
}

/** A new card or a new round: the core or the halves can be hit from now on. */
export function unsealLastStand(ctx: Ctx): void {
  const stand = ctx.s.boss.lastStand;
  if (stand?.kind === "meltdown") stand.sealed = false;
  if (stand?.kind === "split") {
    stand.sealed = false;
    stand.lastHit = null;
  }
}

/**
 * Damage to one half of a split boss: the one the players aim at, or `index`. What is left
 * over when a half is destroyed is lost. Returns what the half took.
 */
export function damageHalf(
  ctx: Ctx,
  amount: number,
  source: DamageType | "direct",
  index?: number,
): number {
  const stand = ctx.s.boss.lastStand;
  if (stand?.kind !== "split" || stand.sealed || amount <= 0) return 0;
  const at = index ?? stand.aim;
  const half = stand.halves[at];
  if (!half || half.life <= 0) return 0;
  const taken = Math.min(half.life, amount);
  half.life -= taken;
  half.damageThisRound += taken;
  if (index === undefined) stand.lastHit = at;
  ctx.emit({ type: "halfDamaged", half: at, amount: taken, life: half.life, source });
  if (half.life > 0) return taken;

  ctx.emit({ type: "halfDestroyed", half: at });
  releaseFromHalf(ctx, at, "defeated");
  const other = stand.halves.findIndex((h) => h.life > 0);
  if (other === -1) endFight(ctx, "won");
  else stand.aim = other;
  return taken;
}

/** The players choose which half their next cards hit. */
export function aimAt(ctx: Ctx, half: number): void {
  const stand = ctx.s.boss.lastStand;
  if (ctx.s.status !== "fighting" || stand?.kind !== "split") reject("wrongTime");
  if ((stand.halves[half]?.life ?? 0) <= 0) reject("wrongTime");
  if (stand.aim === half) return;
  stand.aim = half;
  ctx.emit({ type: "aimChanged", half });
}

/** Damage to the exposed core: every type counts, nothing shields it. Returns what it took. */
export function damageCore(ctx: Ctx, amount: number, source: DamageType | "direct"): number {
  const stand = ctx.s.boss.lastStand;
  if (stand?.kind !== "meltdown" || stand.sealed || amount <= 0) return 0;
  const taken = Math.min(stand.life, amount);
  stand.life -= taken;
  ctx.emit({ type: "coreDamaged", amount: taken, life: stand.life, source });
  if (stand.life === 0) {
    ctx.emit({ type: "coreDefused" });
    endFight(ctx, "won");
  }
  return taken;
}

/** The Attack phase of a countdown round: one round less, or the explosion. */
export function tickMeltdown(ctx: Ctx): void {
  const stand = ctx.s.boss.lastStand;
  if (stand?.kind !== "meltdown") return;
  stand.sealed = false;
  stand.roundsLeft -= 1;
  if (stand.roundsLeft > 0) {
    ctx.emit({ type: "meltdownTick", roundsLeft: stand.roundsLeft });
    return;
  }
  ctx.emit({ type: "coreExploded", damage: stand.damage });
  for (const hero of ctx.s.heroes) damageHero(ctx, hero.id, stand.damage);
  endFight(ctx, "won");
}

/** The boss's last die: defeated, or back with a little life and enraged. */
export function rollLastDie(ctx: Ctx): void {
  const stand = ctx.s.boss.lastStand;
  const definition = ctx.boss.lastStand;
  if (
    ctx.s.status !== "fighting" ||
    stand?.kind !== "lastRoll" ||
    stand.face !== null ||
    definition?.kind !== "lastRoll"
  ) {
    reject("wrongTime");
  }
  const [face, rng] = nextInt(ctx.s.rng, 1, LAST_ROLL_FACES);
  ctx.s.rng = rng;
  stand.face = face;
  const returns = face <= definition.returnFaces;
  ctx.emit({ type: "lastDieRolled", heroId: stand.heroId, face, returns });
  if (!returns) {
    endFight(ctx, "won");
    return;
  }

  const boss = ctx.s.boss;
  boss.life = Math.min(boss.startingLife, lifeFor(ctx, definition.returnLifePerHero));
  // This round's dice are off the table; the next offer comes with the next round.
  boss.dice = null;
  ctx.emit({ type: "bossReturned", life: boss.life });
  enrage(ctx);
  if (stand.attackWaiting) {
    stand.attackWaiting = false;
    startAttackPhase(ctx);
  }
}
