/**
 * Static game data the engine is given: card definitions and the boss definition.
 * These are plain JSON-friendly objects. In M2 they get a schema and load from files.
 */

/** The three damage types (rulebook p. 6). Each has its own boss shield (p. 8). */
export const DAMAGE_TYPES = ["melee", "ranged", "magic"] as const;
export type DamageType = (typeof DAMAGE_TYPES)[number];

/** Status tokens a hero can receive from a boss attack. Tracked on the table, not in the app. */
export type StatusKind = "poison" | "panic" | "paralysis" | "fire" | "curse";

/**
 * A number, or a random whole number between min and max (both included, equal chances).
 * Example of the random form: Meteor Shower deals 1–3 per damage type (rulebook p. 11).
 */
export type ValueDef = number | { readonly random: readonly [min: number, max: number] };

/** Who an instruction applies to: the hero who played the card, a hero of choice, or everyone. */
export type HeroTarget = "self" | "chosen" | "all";

/** One effect on an action card. A card's effects resolve in order (rulebook p. 6). */
export type CardEffect =
  /** Damage to the boss, absorbed first by the shield of the same type (p. 6, 8). */
  | { readonly kind: "attack"; readonly damageType: DamageType; readonly amount: ValueDef }
  /** Like an attack, but only works if an Attack of the same type was played this round (p. 6). */
  | { readonly kind: "support"; readonly damageType: DamageType; readonly amount: ValueDef }
  /** Reduces the planned boss attack against one hero of choice, including yourself (p. 7). */
  | { readonly kind: "protection"; readonly amount: ValueDef }
  /** Lightning: take extra Actions immediately after the current one (p. 7). */
  | { readonly kind: "haste"; readonly actions: number }
  /** Heal / draw / lose health happen on the table; the app only tells the players (p. 7, 10). */
  | { readonly kind: "heal"; readonly amount: number; readonly target: HeroTarget }
  | { readonly kind: "draw"; readonly amount: number; readonly target: HeroTarget }
  | { readonly kind: "loseHealth"; readonly amount: number }
  /** Puts Poison on the boss: 1 damage per token in each Status phase (p. 11). */
  | { readonly kind: "poisonBoss"; readonly amount: number }
  /** Special rules text for the players to resolve themselves. */
  | { readonly kind: "note"; readonly text: string };

interface CardBase {
  /** The number stored in the card's QR code (see docs/ANALYSIS.md §3). */
  readonly id: number;
  readonly name: string;
}

/** Hero (race) and Class cards: health and hand values are added together (p. 4, 6). */
export interface HeroCardDefinition extends CardBase {
  readonly kind: "hero" | "class";
  readonly health: number;
  readonly handSize: number;
}

export interface ActionCardDefinition extends CardBase {
  readonly kind: "action";
  readonly effects: readonly CardEffect[];
}

export type CardDefinition = HeroCardDefinition | ActionCardDefinition;

/** All known cards, keyed by QR id. */
export type CardCatalog = Readonly<Record<number, CardDefinition>>;

export interface BossAttackDefinition {
  readonly name: string;
  /** Damage the targeted hero takes in the Attack phase unless reduced (p. 6). */
  readonly value: number;
  /** Additional effects, applied only if the attack was not reduced to 0 (p. 8). */
  readonly effects?: readonly { readonly status: StatusKind; readonly amount: number }[];
  /** How many copies of this attack are in the boss's attack deck. Default 1. */
  readonly copies?: number;
}

export interface BossShieldDefinition {
  /** First round with a Shield phase. The training fight starts shields in round 2 (p. 6, 8). */
  readonly fromRound: number;
  readonly values: Readonly<Record<DamageType, number>>;
  /**
   * What happens to damage beyond what breaks a shield. false (default): it carries on to the
   * boss. true: it is lost. Matches the original app's `BossShield._discardOverkill` flag; the
   * original default is not yet confirmed (docs/ANALYSIS.md §9).
   */
  readonly discardOverkill?: boolean;
}

export interface BossDefinition {
  readonly id: string;
  readonly name: string;
  /** Boss life = base + perHero × number of heroes. */
  readonly life: { readonly base: number; readonly perHero?: number };
  /**
   * Each round, every hero gets one attack drawn from a shuffled deck built from this list.
   * The deck reshuffles when empty. (How the original assigns attacks is an open question,
   * docs/ANALYSIS.md §9.)
   */
  readonly attacks: readonly BossAttackDefinition[];
  readonly shields?: BossShieldDefinition;
}
