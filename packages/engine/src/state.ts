/**
 * The complete game state. Plain JSON-friendly data (no classes, Maps or Sets), so it can be
 * saved, compared in tests and replayed.
 */
import type {
  BoostedElement,
  BossAttackDefinition,
  BossPosition,
  BossDefinition,
  CardCatalog,
  CardEffect,
  DamageType,
  DifficultyLevel,
  StatusKind,
} from "./definitions";
import type { RngState } from "./rng";

/** The 7 phases of a round, in order (rulebook p. 6). */
export const ROUND_PHASES = [
  "planning", // 1: boss plans one attack per hero
  "shield", //   2: boss receives shields
  "action", //   3: heroes take 3 actions each
  "attack", //   4: boss attacks resolve
  "status", //   5: status effects such as Poison
  "discard", //  6: discard played cards and hand cards over the limit
  "draw", //     7: draw up to the hand limit
] as const;
export type RoundPhase = (typeof ROUND_PHASES)[number];

/** Actions each hero gets per round (rulebook p. 6). */
export const ACTIONS_PER_ROUND = 3;
/** Number of heroes in a fight (rulebook p. 1: "for 2 to 4 Boss fighters"). */
export const MIN_HEROES = 2;
export const MAX_HEROES = 4;

export type GameStatus = "setup" | "fighting" | "won" | "lost";

/** Extra challenges picked before a fight (our rules, not in the original game). */
export const CHALLENGES = ["none", "glassBoss", "ironShields", "shortFuse"] as const;
export type Challenge = (typeof CHALLENGES)[number];

/** Extra table rules picked before a fight (our rules). All off by default. */
export interface FightRules {
  /** An Attack of a type a different hero already attacked with this round deals +1. */
  readonly teamCombos: boolean;
  /** From round 2, each round brings an arena event (fog, tailwind, falling rocks…). */
  readonly arenaEvents: boolean;
  readonly challenge: Challenge;
  /**
   * The app keeps every hero's health instead of the counters on the table. It never ends the
   * fight by itself: at 0 health it tells the players, who decide.
   */
  readonly trackHealth: boolean;
}

export const DEFAULT_RULES: FightRules = {
  teamCombos: false,
  arenaEvents: false,
  challenge: "none",
  trackHealth: false,
};

/** This round's arena event: damage changes per type, and damage to every hero at its start. */
export interface ArenaState {
  readonly name: string;
  readonly modifiers: Readonly<Partial<Record<DamageType, number>>>;
  readonly heroDamage: number;
}

export interface HeroState {
  readonly id: string;
  readonly name: string;
  readonly heroCardId: number;
  readonly classCardId: number;
  /** Starting health = hero card + class card (p. 4). */
  readonly startingHealth: number;
  /**
   * Health left, kept only with the `trackHealth` rule (our rule); otherwise it stays at the
   * starting health and the players count on the table (p. 10).
   */
  readonly health: number;
  /** Hand limit = hero card + class card hand values (p. 6). Shown only. */
  readonly handLimit: number;
  /** Actions left this round (the white dots, p. 6). */
  readonly actionsLeft: number;
  /** Extra actions from Lightning that this hero must take right now (p. 7). */
  readonly immediateActions: number;
  /**
   * Grabbed by a guard of a diving boss (our rule): one action fewer next round. Set in the
   * Attack phase, cleared at the next Attack phase.
   */
  readonly grabbed: boolean;
  /** Hunted by the boss this round (our rule): its attack on this hero is stronger. */
  readonly hunted: boolean;
  /** Charmed by the boss this round (our rule): this hero's next hit heals the boss instead. */
  readonly charmed: boolean;
  /** Damage this hero dealt this round, for hunting (boss, shields and guards). */
  readonly damageThisRound: number;
  /** For the fight recap. */
  readonly stats: HeroStats;
  /** Status tokens on the hero card (p. 8, 12–15). */
  readonly statuses: Readonly<Record<StatusKind, number>>;
  /** Cards this hero may play without spending an Action (Lucky Charm, p. 13). */
  readonly freePlays: number;
  /** Extra damage waiting for the first Attack of this hero's next hand card (boostNextAttack). */
  readonly attackBoost: number;
  /** Phoenix Owl is waiting: this hero's next Attack also heals a hero of choice. */
  readonly attackHeal: boolean;
  /** Bonuses waiting for this hero's next hand card (boostNext). */
  readonly nextBoosts: readonly CardBoost[];
  /** Bonuses on everything of a kind this hero plays until the end of the round (roundBonus). */
  readonly roundBonuses: readonly RoundBonus[];
  /** repeatNext: this hero's next hand card resolves twice if it has an Attack of this type. */
  readonly repeatNext: DamageType | null;
  /** How often this hero used each item this fight, by card id (Healing Potion limit, p. 9). */
  readonly itemsUsed: Readonly<Record<number, number>>;
}

/** Extra strength for effects of one kind on a card (boostNext). */
export interface CardBoost {
  readonly element: BoostedElement;
  readonly amount: number;
  /** Only effects of this damage type; left out: any. */
  readonly damageType?: DamageType;
  /** Every matching effect on the card; otherwise only the first. */
  readonly every?: true;
}

/** Extra strength until the end of the round, from a card (roundBonus). */
export interface RoundBonus {
  /** The card that gave it: the same card played again moves the bonus. */
  readonly cardId: number;
  readonly element: BoostedElement;
  readonly amount: number;
}

/** A hero's hand limit after Paralysis: −1 per token, in the Discard and Draw phases (p. 14). */
export function effectiveHandLimit(hero: HeroState): number {
  return Math.max(0, hero.handLimit - hero.statuses.paralysis);
}

export const NO_STATUSES: Readonly<Record<StatusKind, number>> = {
  poison: 0,
  panic: 0,
  paralysis: 0,
  fire: 0,
  curse: 0,
};

export interface PlannedAttack {
  readonly name: string;
  /** Remaining damage; Protection reduces it (p. 7). */
  readonly value: number;
  readonly effects: NonNullable<BossAttackDefinition["effects"]>;
  /** Life the boss regains if this attack hits (our rule). */
  readonly heal?: number;
  /** The players don't see the value until the attack hits (a secret attack). */
  readonly secret?: true;
}

export interface BossState {
  readonly name: string;
  readonly life: number;
  readonly startingLife: number;
  /** Current shields, or null when the boss has none this round. */
  readonly shields: Readonly<Record<DamageType, number>> | null;
  /** Poison tokens on the boss: 1 damage each Status phase (p. 11). */
  readonly poison: number;
  /** Enraged bosses hit harder (p. 10, 13). */
  readonly enraged: boolean;
  /** The round the boss enraged, for the growing enrage bonus; null before. */
  readonly enragedRound: number | null;
  /** Ground, air or water: which damage types reach it (our rule, not in the original game). */
  readonly position: BossPosition;
  /** Down for good: it can't take off or dive again this fight. */
  readonly grounded: boolean;
  /** Guards of a diving boss, in order; cut ones stay with life 0 until the boss surfaces. */
  readonly guards: readonly GuardState[];
  /** The damage type that deals extra damage, until the next weak spot (our rule). */
  readonly weakSpot: { readonly type: DamageType; readonly bonus: number } | null;
  readonly charge: ChargeState | null;
  /** This round's dice (our rule), or null when the boss has not offered them. */
  readonly dice: DiceState | null;
  /** What a sticky boss holds (our rule, see cube.ts), or null for every other boss. */
  readonly cube: CubeState | null;
  /** The boss's young stand in front of it (our rule): `bite` per living one each round. */
  readonly brood: { readonly bite: number } | null;
  /** The boss's last stand (our rule, see laststand.ts); null until it reaches 0 life. */
  readonly lastStand: LastStandState | null;
  /** The app hides the boss's numbers from the players (our rule). */
  readonly veiled: boolean;
  /** The fight has moved underground (our rule): ranged damage is halved. */
  readonly cavedIn: boolean;
  /** The boss has shown its true form (our rule): it uses its `trueForm` attacks. */
  readonly unmasked: boolean;
  /** Names of attacks left out of the attack deck (locked attacks) in the current attack list. */
  readonly lockedAttacks: readonly string[];
  /** Indices into the boss definition's expanded attack list. */
  readonly attackDeck: readonly number[];
  readonly attackDiscard: readonly number[];
  /** Values still to draw for each damage type whose shield is a pool. Empty: reshuffle it. */
  readonly shieldDecks: Readonly<Record<DamageType, readonly number[]>>;
}

export interface HeroStats {
  /** Damage dealt to the boss, its shields and its guards. */
  readonly damage: number;
  /** Cards played and items used. */
  readonly cards: number;
  readonly shieldsBroken: number;
  /** The single card that dealt the most damage. */
  readonly bestHit: { readonly cardId: number; readonly damage: number } | null;
}

export const NO_STATS: HeroStats = { damage: 0, cards: 0, shieldsBroken: 0, bestHit: null };

/** The boss's dice for this round (our rule, see dice.ts). */
export interface DiceState {
  /** Damage waiting to be cashed in. */
  readonly pot: number;
  /** Good rolls so far: the next roll busts on this many faces plus one. */
  readonly rolls: number;
  /** Still on offer: nobody busted, cashed in or played a card yet. */
  readonly open: boolean;
  /** The face of the last roll, for the table to see. */
  readonly lastFace: number | null;
  /** The last roll busted. */
  readonly bust: boolean;
  /** Damage dealt to the boss when the pot was cashed in; 0 until then. */
  readonly cashed: number;
}

/** A boss that reached 0 life and did not fall (our rule, see laststand.ts). */
export type LastStandState =
  | {
      readonly kind: "meltdown";
      /** Life of the exposed core. */
      readonly life: number;
      readonly startingLife: number;
      /** Attack phases left until it explodes. */
      readonly roundsLeft: number;
      /** What the explosion deals to every hero. */
      readonly damage: number;
      /** The card that exposed the core is still resolving: its damage is lost. */
      readonly sealed: boolean;
    }
  | {
      readonly kind: "lastRoll";
      /** Who rolls. */
      readonly heroId: string;
      /** The face rolled, or null while the fight waits for the roll. */
      readonly face: number | null;
      /** The Attack phase was due while the roll was open; it runs if the boss returns. */
      readonly attackWaiting: boolean;
    }
  | {
      readonly kind: "split";
      /** The two halves the boss burst into; a destroyed one stays with life 0. */
      readonly halves: readonly HalfState[];
      /** The half the heroes' cards hit; the players may change it. */
      readonly aim: number;
      /** The half the card in play has hit, for the sticky die. */
      readonly lastHit: number | null;
      /** The card that split the boss is still resolving: its damage is lost. */
      readonly sealed: boolean;
    };

/** One half of a boss that split in two (our rule). */
export interface HalfState {
  readonly life: number;
  readonly startingLife: number;
  /** Damage it took this round, for shaking its cards loose. */
  readonly damageThisRound: number;
  /** Shaken this round: it gave its cards back and can't grip until the next round. */
  readonly shaken: boolean;
}

/** What a sticky boss has swallowed (our rule, see cube.ts). */
export interface CubeState {
  /** Melee cards inside, oldest first, with the round they went in. */
  readonly swallowed: readonly {
    readonly heroId: string;
    readonly cardId: number;
    readonly round: number;
    /** Once the boss has split: which half holds the card. */
    readonly half?: number;
  }[];
  /** The heroes shook it this round: it gave everything back and can't grip until next round. */
  readonly shaken: boolean;
  /** The last die rolled for a melee card this round, for the table to see. */
  readonly lastRoll: {
    readonly face: number;
    readonly stuck: boolean;
    readonly heroId: string;
    readonly cardId: number;
  } | null;
  /** Dice rolled this fight; a new number means a new throw to show. */
  readonly rolls: number;
  /** A hero inside the boss, taking `damage` every Attack phase until freed. */
  readonly engulfed: {
    readonly heroId: string;
    readonly damage: number;
    readonly needed: number;
    readonly dealt: number;
  } | null;
}

/** A big attack the boss is charging (our rule). */
export interface ChargeState {
  readonly name: string;
  /** Attack phases left until it goes off, this round's included. */
  readonly roundsLeft: number;
  readonly damage: number;
  /** Damage the heroes must deal to the boss to break it. */
  readonly needed: number;
  readonly dealt: number;
}

export interface GuardState {
  readonly name: string;
  readonly life: number;
  readonly startingLife: number;
}

/** A card whose resolution is paused because the players must choose a hero. */
export interface PendingCard {
  readonly heroId: string;
  readonly cardId: number;
  /** The effect waiting for a choice, followed by the effects not resolved yet. */
  readonly remaining: readonly CardEffect[];
}

/**
 * Why the players must choose a hero: who gets the Protection, the healing ("heal" is only asked
 * with the `trackHealth` rule), the status cure or the extra action, or whose boss attack the
 * hero takes over.
 */
export type HeroChoiceReason =
  "protection" | "heal" | "cure" | "grantAction" | "takeAttack" | "roundBonus";

/** What the engine is waiting for. The UI shows the matching controls. */
export type Prompt =
  | { readonly kind: "setup" }
  | { readonly kind: "chooseStartingHero" }
  | { readonly kind: "action"; readonly heroId: string }
  | {
      readonly kind: "chooseHero";
      readonly heroId: string;
      /** "heal" is only asked with the `trackHealth` rule. */
      readonly reason: HeroChoiceReason;
    }
  /** Which boss shield a card lowers (lowerShield without a shield). */
  | { readonly kind: "chooseShield"; readonly heroId: string }
  | { readonly kind: "confirm"; readonly phase: RoundPhase }
  | { readonly kind: "none" };

export interface GameState {
  readonly status: GameStatus;
  readonly round: number;
  readonly phase: RoundPhase;
  readonly prompt: Prompt;
  readonly rng: RngState;
  /** Chosen before the fight (p. 10). Scales boss attacks and shields. */
  readonly difficulty: DifficultyLevel;
  /** Multiplies the boss's life and difficulty factor (our rule, for campaigns). Normally 1. */
  readonly bossStrength: number;
  readonly bossDefinition: BossDefinition;
  readonly cards: CardCatalog;
  /** Heroes in clockwise seating order (turn order, p. 6). */
  readonly heroes: readonly HeroState[];
  readonly nextHeroNumber: number;
  readonly boss: BossState;
  /** This round's boss attack per hero id (p. 6). */
  readonly plannedAttacks: Readonly<Record<string, PlannedAttack>>;
  readonly rules: FightRules;
  /** This round's arena event, when arena events are on (from round 2). */
  readonly arena: ArenaState | null;
  /** Who attacked with which type this round, for team combos. */
  readonly attacksThisRound: readonly {
    readonly heroId: string;
    readonly damageType: DamageType;
  }[];
  /** Damage types of Attacks (not Supports) played this round, for the Support rule (p. 6). */
  readonly attackTypesPlayed: readonly DamageType[];
  readonly pendingCard: PendingCard | null;
  /** The card being resolved and the damage it has dealt so far, for the best-hit stat. */
  readonly currentCard: {
    readonly heroId: string;
    readonly cardId: number;
    readonly damage: number;
    /** Extra damage for this card's first Attack, taken from the hero's attackBoost. */
    readonly boost: number;
    /** Bonuses for this card's effects, taken from the hero's nextBoosts. */
    readonly boosts?: readonly CardBoost[];
    /** This card broke a boss shield (for ifShieldBroken). */
    readonly brokeShield?: boolean;
    /** Strength of this card's latest Attack, before shields. */
    readonly lastAttack?: number;
    /** Phoenix Owl: this card's first Attack also heals a hero of choice by its strength. */
    readonly heals: boolean;
    /** The hero chosen for this card's last choice; "this Hero" on the card means them. */
    readonly chosenHeroId: string | null;
    /** A boss reaction made this card weaker by this much (weakenCard). */
    readonly weakenedBy?: number;
    /** A boss reaction stopped this card's effects (denyCard). */
    readonly denied?: boolean;
  } | null;
  /** A hero who was given an action by a card and takes it as soon as that card is done. */
  readonly grantedTurn: string | null;
  /** Heroes whose turn was interrupted by a given action, to go back to (last one first). */
  readonly actionReturn: readonly string[];
  /** The last card with an Attack played this fight, for repeatCard. */
  readonly lastAttackCardId: number | null;
  /** Boss reaction abilities still to be cancelled by Anti-Boss-3000 (p. 11). */
  readonly reactionBlocks: number;
  /** Indices of boss abilities that may not fire again (once-only abilities that fired). */
  readonly abilitiesUsed: readonly number[];
  /** Reactions limited to once per hero per round that fired this round, as `index:heroId`. */
  readonly reactionsThisRound: readonly string[];
}
