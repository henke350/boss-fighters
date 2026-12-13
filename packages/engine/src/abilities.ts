/**
 * Boss abilities (rulebook p. 9: "Boss abilities"), enrage (p. 10, 13), difficulty scaling (p. 10)
 * and hero status tokens (p. 8, 12–15).
 *
 * An ability is a trigger plus a list of actions, written in the boss file. The engine checks
 * abilities at fixed moments: the start of each round, after boss life changes, when a card is
 * scanned, and when a shield breaks. Ability actions never damage the boss, so they can't set off
 * further abilities.
 */
import { damageHero, type Ctx } from "./context";
import {
  DAMAGE_TYPES,
  type AbilityAction,
  type AbilityCondition,
  type BossPosition,
  type AbilityTarget,
  type AbilityTrigger,
  type BossAttackDefinition,
  type BossDefinition,
  type BossDifficultyDefinition,
  DIFFICULTY_STEPS,
  type DifficultyLevel,
  type GuardsDefinition,
  type ActionCardDefinition,
  type DamageType,
  type ItemCardDefinition,
  type StatusKind,
} from "./definitions";
import { engulf } from "./cube";
import { offerDice } from "./dice";
import { awaitingLastRoll, meltingDown, splitInTwo } from "./laststand";
import { attacksOf, fullAttackDeck, lockedAtStart } from "./attackdeck";
import { nextInt, shuffle } from "./rng";
import { raiseShields, redrawAttack } from "./round";
import type { RoundPhase } from "./state";

/** A moment at which boss abilities are checked. */
export type AbilityMoment =
  | { readonly on: "roundStart"; readonly round: number }
  | { readonly on: "lifeChanged" }
  | { readonly on: "cardPlayed"; readonly card: ActionCardDefinition | ItemCardDefinition }
  | { readonly on: "shieldBroken"; readonly damageType: DamageType };

/** Phases in which this round's planned attacks have not hit yet. */
const BEFORE_ATTACK: readonly RoundPhase[] = ["planning", "shield", "action"];

/** Fire every boss ability whose trigger matches this moment, in the order of the boss file. */
export function checkAbilities(ctx: Ctx, moment: AbilityMoment): void {
  // A boss making its last stand has stopped everything else.
  const boss = ctx.s.boss;
  if (meltingDown(boss) || awaitingLastRoll(boss) || splitInTwo(boss)) return;
  const abilities = ctx.boss.abilities ?? [];
  abilities.forEach((ability, index) => {
    if (ctx.s.status !== "fighting") return;
    if (ctx.s.abilitiesUsed.includes(index)) return;
    if (!matches(ctx, ability.when, moment)) return;
    if (ability.if && !holds(ctx, ability.if)) return;
    // Once per hero per round (our rule): remembered per ability and hero until the round ends.
    const hero = activeHeroId(ctx);
    const limitKey = ability.limit === "perHeroPerRound" && hero ? `${index}:${hero}` : null;
    if (limitKey && ctx.s.reactionsThisRound.includes(limitKey)) return;

    // Anti-Boss-3000 cancels the next reaction ability (p. 11).
    if (ability.when.on === "cardPlayed" && ctx.s.reactionBlocks > 0) {
      ctx.s.reactionBlocks -= 1;
      ctx.emit({ type: "abilityBlocked", index, name: ability.name });
      return;
    }

    if (limitKey) ctx.s.reactionsThisRound.push(limitKey);
    if (ability.once || ability.when.on === "lifeAtMost") {
      ctx.s.abilitiesUsed.push(index);
    }
    ctx.emit(
      ability.when.on === "cardPlayed"
        ? { type: "abilityTriggered", index, name: ability.name, reaction: true }
        : { type: "abilityTriggered", index, name: ability.name },
    );
    for (const action of ability.then) {
      runAction(ctx, action);
    }
  });
}

function holds(ctx: Ctx, condition: AbilityCondition): boolean {
  const boss = ctx.s.boss;
  if (condition.position !== undefined && boss.position !== condition.position) return false;
  if (condition.grounded !== undefined && boss.grounded !== condition.grounded) return false;
  if (condition.enraged !== undefined && boss.enraged !== condition.enraged) return false;
  if (condition.shieldUp !== undefined && (boss.shields?.[condition.shieldUp] ?? 0) <= 0) {
    return false;
  }
  if (
    condition.lifeAtMost !== undefined &&
    boss.life * 100 > boss.startingLife * condition.lifeAtMost
  ) {
    return false;
  }
  return true;
}

function matches(ctx: Ctx, when: AbilityTrigger, moment: AbilityMoment): boolean {
  switch (when.on) {
    case "roundStart": {
      if (moment.on !== "roundStart") return false;
      if (when.round !== undefined) return moment.round === when.round;
      const from = when.from ?? 1;
      const every = when.every ?? 1;
      return moment.round >= from && (moment.round - from) % every === 0;
    }
    case "lifeAtMost": {
      if (moment.on !== "lifeChanged") return false;
      const { life, startingLife } = ctx.s.boss;
      return life > 0 && life * 100 <= startingLife * when.percent;
    }
    case "cardPlayed":
      if (moment.on !== "cardPlayed") return false;
      if (when.cardKind !== undefined && moment.card.kind !== when.cardKind) return false;
      return moment.card.effects.some(
        (effect) =>
          (when.effect === undefined || effect.kind === when.effect) &&
          (when.damageType === undefined ||
            ("damageType" in effect && effect.damageType === when.damageType)),
      );
    case "shieldBroken":
      return (
        moment.on === "shieldBroken" &&
        (when.damageType === undefined || when.damageType === moment.damageType)
      );
  }
}

function runAction(ctx: Ctx, action: AbilityAction): void {
  const boss = ctx.s.boss;
  switch (action.do) {
    case "message":
      ctx.emit({ type: "bossMessage", text: action.text });
      return;
    case "healBoss": {
      const amount = Math.max(0, Math.min(action.amount, boss.startingLife - boss.life));
      if (amount === 0) return;
      boss.life += amount;
      ctx.emit({ type: "bossHealed", amount, life: boss.life });
      return;
    }
    case "raiseShield": {
      const shields = (boss.shields ??= { melee: 0, ranged: 0, magic: 0 });
      const types = action.damageType === "all" ? DAMAGE_TYPES : [action.damageType];
      for (const damageType of types) {
        shields[damageType] += action.amount;
        ctx.emit({
          type: "shieldRaised",
          damageType,
          amount: action.amount,
          value: shields[damageType],
        });
      }
      return;
    }
    case "strengthenAttacks":
      if (!BEFORE_ATTACK.includes(ctx.s.phase)) return;
      for (const heroId of targets(ctx, action.target)) {
        strengthenAttack(ctx, heroId, action.amount);
      }
      return;
    case "redrawAttack":
      if (!BEFORE_ATTACK.includes(ctx.s.phase)) return;
      for (const heroId of targets(ctx, action.target)) {
        redrawAttack(ctx, heroId);
      }
      return;
    case "redrawShields":
      if (!boss.shields || !ctx.boss.shields) return;
      raiseShields(ctx);
      return;
    case "unlockAttacks":
      unlockAttacks(ctx, action.attacks);
      return;
    case "lockAttacks":
      lockAttacks(ctx, action.attacks);
      return;
    case "giveStatus":
      for (const heroId of targets(ctx, action.target)) {
        changeStatus(ctx, heroId, action.status, action.amount);
      }
      return;
    case "damageHeroes":
      for (const heroId of targets(ctx, action.target)) {
        damageHero(ctx, heroId, action.amount);
      }
      return;
    case "enrage":
      enrage(ctx);
      return;
    case "takeOff":
      if (!leaveGround(ctx, "air")) return;
      ctx.emit({ type: "bossTookOff" });
      return;
    case "dive":
      if (!leaveGround(ctx, "water")) return;
      ctx.emit({ type: "bossDived" });
      raiseGuards(ctx, action.guards);
      return;
    case "burrow":
      if (!leaveGround(ctx, "underground")) return;
      ctx.emit({ type: "bossBurrowed" });
      raiseGuards(ctx, action.guards);
      return;
    case "emerge": {
      const standing = boss.guards.filter((guard) => guard.life > 0).length;
      const change = returnToGround(ctx, "underground", action.forGood === true);
      if (change === "pinned") ctx.emit({ type: "bossPinned", position: "underground" });
      if (change !== "moved") return;
      ctx.emit({ type: "bossEmerged", forGood: action.forGood === true });
      if (boss.guards.length > 0) {
        boss.guards = [];
        ctx.emit({ type: "guardsSank", count: standing });
      }
      return;
    }
    case "weakSpot": {
      const choices = DAMAGE_TYPES.filter((type) => type !== boss.weakSpot?.type);
      const [index, rng] = nextInt(ctx.s.rng, 0, choices.length - 1);
      ctx.s.rng = rng;
      const type = choices[index] ?? "melee";
      boss.weakSpot = { type, bonus: action.bonus };
      ctx.emit({ type: "weakSpotChosen", damageType: type, bonus: action.bonus });
      return;
    }
    case "charge": {
      if (boss.charge) return;
      const damage = scaleByDifficulty(ctx, action.damage);
      const needed = scaleByDifficulty(ctx, action.breakAt);
      boss.charge = { name: action.name, roundsLeft: action.rounds, damage, needed, dealt: 0 };
      ctx.emit({ type: "chargeStarted", name: action.name, rounds: action.rounds, damage, needed });
      return;
    }
    case "huntPrey":
      huntPrey(ctx, action.amount);
      return;
    case "charm": {
      const target = topDamageDealer(ctx);
      if (!target) return;
      for (const hero of ctx.s.heroes) hero.charmed = hero.id === target.id;
      ctx.emit({ type: "heroCharmed", heroId: target.id });
      return;
    }
    case "offerDice":
      offerDice(ctx);
      return;
    case "caveIn":
      if (boss.cavedIn) return;
      boss.cavedIn = true;
      ctx.emit({ type: "cavedIn" });
      return;
    case "unmask": {
      if (boss.unmasked) return;
      boss.unmasked = true;
      const freed = ctx.s.heroes.filter((hero) => hero.charmed).map((hero) => hero.id);
      for (const hero of ctx.s.heroes) hero.charmed = false;
      if (ctx.boss.trueForm) {
        boss.lockedAttacks = lockedAtStart(ctx.boss.trueForm.attacks);
        const [deck, rng] = shuffle(ctx.s.rng, fullAttackDeck(ctx.boss, true, boss.lockedAttacks));
        ctx.s.rng = rng;
        boss.attackDeck = deck;
        boss.attackDiscard = [];
      }
      ctx.emit({ type: "bossUnmasked", name: ctx.boss.trueForm?.name ?? boss.name, freed });
      return;
    }
    case "veil":
      if (boss.veiled) return;
      boss.veiled = true;
      ctx.emit({ type: "bossVeiled" });
      return;
    case "callBrood": {
      if (boss.brood) return;
      const { name, perHero } = action.guards;
      const life = scaleByDifficulty(ctx, action.guards.life);
      const count = perHero * ctx.s.heroes.length;
      boss.guards = Array.from({ length: count }, () => ({ name, life, startingLife: life }));
      boss.brood = { bite: action.bite };
      ctx.emit({ type: "broodCalled", name, count, life, bite: action.bite });
      return;
    }
    case "engulf":
      engulf(ctx, action.damage, action.freeAt);
      return;
    case "land": {
      const change = returnToGround(ctx, "air", action.forGood === true);
      if (change === "pinned") ctx.emit({ type: "bossPinned", position: "air" });
      if (change !== "moved") return;
      ctx.emit({ type: "bossLanded", forGood: action.forGood === true });
      return;
    }
    case "surface": {
      const standing = boss.guards.filter((guard) => guard.life > 0).length;
      const change = returnToGround(ctx, "water", action.forGood === true);
      if (change === "pinned") ctx.emit({ type: "bossPinned", position: "water" });
      if (change !== "moved") return;
      ctx.emit({ type: "bossSurfaced", forGood: action.forGood === true });
      if (boss.guards.length > 0) {
        boss.guards = [];
        ctx.emit({ type: "guardsSank", count: standing });
      }
      return;
    }
    case "weakenCard": {
      const card = ctx.s.currentCard;
      if (!card || card.denied) return;
      card.weakenedBy = (card.weakenedBy ?? 0) + action.amount;
      ctx.emit({
        type: "cardWeakened",
        heroId: card.heroId,
        cardId: card.cardId,
        amount: action.amount,
      });
      return;
    }
    case "denyCard": {
      const card = ctx.s.currentCard;
      if (!card || card.denied) return;
      card.denied = true;
      ctx.emit({ type: "cardDenied", heroId: card.heroId, cardId: card.cardId });
      return;
    }
    default: {
      const unhandled: never = action;
      throw new Error(`Unhandled boss ability action: ${JSON.stringify(unhandled)}`);
    }
  }
}

/** The guards a diving or burrowing boss leaves behind, one set per hero. */
function raiseGuards(ctx: Ctx, guards: GuardsDefinition | undefined): void {
  if (!guards) return;
  const { name, perHero } = guards;
  const life = scaleByDifficulty(ctx, guards.life);
  const count = perHero * ctx.s.heroes.length;
  ctx.s.boss.guards = Array.from({ length: count }, () => ({ name, life, startingLife: life }));
  ctx.emit({ type: "guardsRose", name, count, life });
}

/** Round start, once attacks are planned: every one of the boss's young bites a random hero. */
export function broodBites(ctx: Ctx): void {
  const brood = ctx.s.boss.brood;
  if (!brood || ctx.s.heroes.length === 0) return;
  for (const guard of ctx.s.boss.guards) {
    if (guard.life <= 0) continue;
    const [index, rng] = nextInt(ctx.s.rng, 0, ctx.s.heroes.length - 1);
    ctx.s.rng = rng;
    const hero = ctx.s.heroes[index];
    if (!hero) continue;
    ctx.emit({ type: "broodBit", heroId: hero.id, amount: brood.bite });
    strengthenAttack(ctx, hero.id, brood.bite);
  }
}

/** The hero who dealt the most damage last round (ties: random), or none if nobody did. */
function topDamageDealer(ctx: Ctx): { readonly id: string } | undefined {
  const most = Math.max(0, ...ctx.s.heroes.map((hero) => hero.damageThisRound));
  if (most <= 0) return undefined;
  const top = ctx.s.heroes.filter((hero) => hero.damageThisRound === most);
  const [index, rng] = nextInt(ctx.s.rng, 0, top.length - 1);
  ctx.s.rng = rng;
  return top[index];
}

/** Hunt the hero who dealt the most damage last round (ties: random). */
function huntPrey(ctx: Ctx, amount: number): void {
  const prey = topDamageDealer(ctx);
  if (!prey) return;
  for (const hero of ctx.s.heroes) hero.hunted = hero.id === prey.id;
  ctx.emit({ type: "preyHunted", heroId: prey.id, amount });
  strengthenAttack(ctx, prey.id, amount);
}

/** Take off or dive, if the boss is on the ground and still free to leave it. */
function leaveGround(ctx: Ctx, to: Exclude<BossPosition, "ground">): boolean {
  const boss = ctx.s.boss;
  if (boss.position !== "ground" || boss.grounded) return false;
  boss.position = to;
  return true;
}

/**
 * Land or surface from `from`: "moved". With `forGood` the boss also stays down for the rest of
 * the fight; if it was already on the ground, that alone is the change: "pinned".
 */
function returnToGround(
  ctx: Ctx,
  from: Exclude<BossPosition, "ground">,
  forGood: boolean,
): "moved" | "pinned" | null {
  const boss = ctx.s.boss;
  const moving = boss.position === from;
  const pinning = forGood && !boss.grounded && boss.position === "ground";
  if (!moving && !pinning) return null;
  boss.position = "ground";
  if (forGood) boss.grounded = true;
  return moving ? "moved" : "pinned";
}

/** The hero whose action is being resolved right now, if any. */
function activeHeroId(ctx: Ctx): string | null {
  const prompt = ctx.s.prompt;
  if (prompt.kind === "action" || prompt.kind === "chooseHero" || prompt.kind === "chooseShield") {
    return prompt.heroId;
  }
  return null;
}

function targets(ctx: Ctx, target: AbilityTarget): string[] {
  const heroes = ctx.s.heroes;
  if (heroes.length === 0) return [];
  if (target === "all") return heroes.map((h) => h.id);
  if (target === "hunted") return heroes.filter((h) => h.hunted).map((h) => h.id);
  const active = target === "active" ? activeHeroId(ctx) : null;
  if (active) return [active];
  const [index, rng] = nextInt(ctx.s.rng, 0, heroes.length - 1);
  ctx.s.rng = rng;
  const hero = heroes[index];
  return hero ? [hero.id] : [];
}

function strengthenAttack(ctx: Ctx, heroId: string, by: number): void {
  const planned = ctx.s.plannedAttacks[heroId];
  if (!planned || by === 0) return;
  planned.value = Math.max(0, planned.value + by);
  ctx.emit({ type: "attackStrengthened", heroId, by, value: planned.value });
}

/**
 * The boss becomes enraged: from now on every planned attack gets the enrage bonus (p. 10, 13).
 * Attacks already planned this round get it too, if they haven't hit yet.
 */
export function enrage(ctx: Ctx): void {
  if (ctx.s.boss.enraged) return;
  ctx.s.boss.enraged = true;
  ctx.s.boss.enragedRound = ctx.s.round;
  ctx.emit({ type: "bossEnraged", round: ctx.s.round });
  // Attacks already planned this round get the first round's bonus, scaled like the attacks.
  const bonus = scaleByDifficulty(ctx, ctx.boss.enrage?.attackBonus ?? 0);
  if (bonus !== 0 && BEFORE_ATTACK.includes(ctx.s.phase)) {
    for (const hero of ctx.s.heroes) strengthenAttack(ctx, hero.id, bonus);
  }
}

/**
 * Named locked attacks join the attack deck, every copy, shuffled into what is left to draw
 * (docs/ANALYSIS.md §5.8, `EnDisableShieldOrAttack`). Attacks already open are left alone.
 */
function unlockAttacks(ctx: Ctx, names: readonly string[]): void {
  const boss = ctx.s.boss;
  const opened = names.filter((name) => boss.lockedAttacks.includes(name));
  if (opened.length === 0) return;
  boss.lockedAttacks = boss.lockedAttacks.filter((name) => !opened.includes(name));
  const added = attacksOf(ctx.boss, boss.unmasked).flatMap((attack, index) =>
    opened.includes(attack.name) ? Array.from({ length: attack.copies ?? 1 }, () => index) : [],
  );
  const [deck, rng] = shuffle(ctx.s.rng, [...boss.attackDeck, ...added]);
  ctx.s.rng = rng;
  boss.attackDeck = deck;
  ctx.emit({ type: "attacksUnlocked", names: opened });
}

/**
 * Named attacks leave the attack deck and its discard. An attack already planned this round still
 * hits. The boss always keeps at least one open attack, so the last one asked for stays.
 */
function lockAttacks(ctx: Ctx, names: readonly string[]): void {
  const boss = ctx.s.boss;
  const attacks = attacksOf(ctx.boss, boss.unmasked);
  const closed: string[] = [];
  for (const name of names) {
    if (boss.lockedAttacks.includes(name) || closed.includes(name)) continue;
    if (!attacks.some((attack) => attack.name === name)) continue;
    const open = attacks.filter(
      (attack) => !boss.lockedAttacks.includes(attack.name) && !closed.includes(attack.name),
    );
    if (open.length <= 1) break;
    closed.push(name);
  }
  if (closed.length === 0) return;
  boss.lockedAttacks = [...boss.lockedAttacks, ...closed];
  const isOpen = (index: number) => !closed.includes(attacks[index]?.name ?? "");
  boss.attackDeck = boss.attackDeck.filter(isOpen);
  boss.attackDiscard = boss.attackDiscard.filter(isOpen);
  ctx.emit({ type: "attacksLocked", names: closed });
}

/**
 * Scale a boss attack or shield value by the difficulty level (p. 10). Formula and default
 * (no scaling) are documented on BossDifficultyDefinition.
 */
export function scaleByDifficulty(ctx: Ctx, value: number): number {
  return scaleValue(ctx.boss, ctx.s.difficulty, value, ctx.s.bossStrength);
}

/**
 * Scale an attack's value: by the attack's own scaling when it has one, otherwise by the boss's.
 * Each attack in the original app scales itself (docs/ANALYSIS.md §5.6,
 * `RuntimeBossAttack.ScaleDifficulty`).
 */
export function scaleAttack(ctx: Ctx, attack: BossAttackDefinition, value: number): number {
  return scaleValue(
    ctx.boss,
    ctx.s.difficulty,
    value,
    ctx.s.bossStrength,
    attack.difficulty ?? ctx.boss.difficulty,
  );
}

/**
 * The same scaling without a running command, e.g. for the next-attack preview. `scaling`
 * defaults to the boss's; pass an attack's own scaling to scale that attack.
 */
export function scaleValue(
  boss: BossDefinition,
  difficulty: DifficultyLevel,
  value: number,
  strength = 1,
  scaling: BossDifficultyDefinition | undefined = boss.difficulty,
) {
  if (!scaling || value <= 0) return value;
  const factor = (scaling.base + DIFFICULTY_STEPS[difficulty] * scaling.perLevel) * strength;
  return Math.max(1, Math.round(value * factor));
}

/**
 * How much the difficulty level multiplies boss life: base + steps × perLevel, or 1 when the
 * boss's life doesn't scale. Rounded to 3 decimals so e.g. 0.8 + 3 × 0.15 is exactly 1.25.
 */
export function lifeFactor(boss: BossDefinition, difficulty: DifficultyLevel): number {
  const scaling = boss.life.difficulty;
  if (!scaling) return 1;
  return Math.round((scaling.base + DIFFICULTY_STEPS[difficulty] * scaling.perLevel) * 1000) / 1000;
}

/** Add (or with a negative change, remove) a hero's status tokens. Never below 0. */
export function changeStatus(ctx: Ctx, heroId: string, status: StatusKind, change: number): void {
  const hero = ctx.s.heroes.find((h) => h.id === heroId);
  if (!hero) return;
  const before = hero.statuses[status];
  const total = Math.max(0, before + change);
  if (total === before) return;
  hero.statuses[status] = total;
  ctx.emit({ type: "statusChanged", heroId, status, change: total - before, total });
}
