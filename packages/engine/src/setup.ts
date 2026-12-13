/** Setup: forming the hero group and starting the fight (rulebook p. 3–5). */
import { lifeFactor } from "./abilities";
import { findHero, reject, type Ctx } from "./context";
import { beginRound, fullAttackDeck, lockedAtStart } from "./round";
import { shuffle } from "./rng";
import type { DifficultyLevel } from "./definitions";
import {
  CHALLENGES,
  DEFAULT_RULES,
  MAX_HEROES,
  MIN_HEROES,
  NO_STATS,
  NO_STATUSES,
  type FightRules,
} from "./state";

function requireSetup(ctx: Ctx): void {
  if (ctx.s.status !== "setup") reject("wrongTime");
}

/** Register a player by their Hero and Class card (p. 5). Health and hand limit are sums (p. 4, 6). */
export function addHero(ctx: Ctx, name: string, heroCardId: number, classCardId: number): void {
  requireSetup(ctx);
  if (ctx.s.heroes.length >= MAX_HEROES) reject("tooManyHeroes");

  const heroCard = ctx.cards[heroCardId] ?? reject("unknownCard");
  const classCard = ctx.cards[classCardId] ?? reject("unknownCard");
  if (heroCard.kind !== "hero") reject("notAHeroCard");
  if (classCard.kind !== "class") reject("notAClassCard");
  // Each Hero deck and each Class deck exists once (p. 3).
  if (ctx.s.heroes.some((h) => h.heroCardId === heroCardId || h.classCardId === classCardId)) {
    reject("cardAlreadyInGroup");
  }

  const id = `hero-${ctx.s.nextHeroNumber}`;
  ctx.s.nextHeroNumber += 1;
  const startingHealth = heroCard.health + classCard.health;
  const handLimit = heroCard.handSize + classCard.handSize;
  ctx.s.heroes.push({
    id,
    name,
    heroCardId,
    classCardId,
    startingHealth,
    health: startingHealth,
    handLimit,
    actionsLeft: 0,
    immediateActions: 0,
    statuses: { ...NO_STATUSES },
    freePlays: 0,
    attackBoost: 0,
    attackHeal: false,
    nextBoosts: [],
    roundBonuses: [],
    repeatNext: null,
    itemsUsed: {},
    grabbed: false,
    hunted: false,
    charmed: false,
    damageThisRound: 0,
    stats: { ...NO_STATS },
  });
  ctx.emit({ type: "heroAdded", heroId: id, startingHealth, handLimit });
}

export function removeHero(ctx: Ctx, heroId: string): void {
  requireSetup(ctx);
  findHero(ctx, heroId);
  ctx.s.heroes = ctx.s.heroes.filter((h) => h.id !== heroId);
  ctx.emit({ type: "heroRemoved", heroId });
}

export function startFight(
  ctx: Ctx,
  difficulty: DifficultyLevel = 0,
  rules: Partial<FightRules> = {},
  bossStrength = 1,
): void {
  requireSetup(ctx);
  if (ctx.s.heroes.length < MIN_HEROES) reject("notEnoughHeroes");
  if (![0, 1, 2, 3].includes(difficulty)) reject("badDifficulty");
  if (!Number.isFinite(bossStrength) || bossStrength <= 0) reject("badStrength");
  const chosen: FightRules = {
    teamCombos: rules.teamCombos === true,
    arenaEvents: rules.arenaEvents === true,
    challenge: rules.challenge ?? DEFAULT_RULES.challenge,
    trackHealth: rules.trackHealth === true,
  };
  if (!CHALLENGES.includes(chosen.challenge)) reject("badRules");
  ctx.s.rules = chosen;

  const written = ctx.boss.life.base + (ctx.boss.life.perHero ?? 0) * ctx.s.heroes.length;
  // Difficulty and boss strength (our rule) first; then Glass Boss (our challenge): half life,
  // rounded up.
  const full = Math.round(written * lifeFactor(ctx.boss, difficulty) * bossStrength);
  const life = chosen.challenge === "glassBoss" ? Math.ceil(full / 2) : full;
  ctx.s.boss.lockedAttacks = lockedAtStart(ctx.boss.attacks);
  const [shuffled, rng] = shuffle(
    ctx.s.rng,
    fullAttackDeck(ctx.boss, false, ctx.s.boss.lockedAttacks),
  );
  ctx.s.rng = rng;

  ctx.s.status = "fighting";
  ctx.s.difficulty = difficulty;
  ctx.s.bossStrength = bossStrength;
  ctx.s.boss.life = life;
  ctx.s.boss.startingLife = life;
  ctx.s.boss.attackDeck = shuffled;
  ctx.s.boss.attackDiscard = [];
  ctx.emit({ type: "fightStarted", bossLife: life, difficulty });
  beginRound(ctx, 1);
}
